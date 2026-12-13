"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { reforzarRegla } from "@/lib/reglas";
import { etiquetarPorReglas } from "@/lib/etiquetasServidor";
import { vincularInmueblesPorCategoria } from "@/lib/inmueblesServidor";
import { clasificarFecha, motivoRechazoCorto, nombreCuenta } from "@/lib/cuentasCerradas";
import { cargarCuentasConCierre } from "@/lib/cuentasCerradasServidor";

// Glosario v2, mejora 2: filas que no se importan (con su motivo) y filas que se importan con
// aviso (cuenta cerrada, fecha igual o anterior a su cierre).
export type FilaListada = { fecha: string; descripcion: string; importe: number; motivo: string };

const resumenFila = (f: { fecha: string; descripcion: string; importe: number }, motivo: string): FilaListada => ({
  fecha: f.fecha,
  descripcion: f.descripcion,
  importe: f.importe,
  motivo,
});

export type FilaImportar = {
  fecha: string;
  descripcion: string;
  importe: number;
  tipo: "ingreso" | "gasto";
  categoria_id: string | null;
  previstoId?: string | null;
  // Datos de inversión, cuando el extracto es el de un bróker y los trae (tanda 10).
  // Si vienen los dos primeros, la importación registra además la operación en el libro
  // de la posición con ese ISIN, y la da de alta si no existía.
  isin?: string | null;
  participaciones?: number | null;
  precio?: number | null;
  comision?: number | null;
  nombreActivo?: string | null;
  tipoActivo?: string | null;
  // Glosario: IBAN de la contraparte. Si es el de una cuenta propia de la misma propiedad,
  // la base de datos deja una RECOMENDACIÓN de traspaso; no lo convierte sola.
  ibanContraparte?: string | null;
};

export type FilaTraspasoImportar = {
  fecha: string;
  descripcion: string;
  importe: number;
  categoria_id: string | null;
  cuentaContraparteId: string;
};

export async function importarMovimientos(cuenta_id: string, filasArchivo: FilaImportar[]) {
  const supabase = await createClient();
  let filas = filasArchivo;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false as const, error: "No autenticado." };
  if (filas.length === 0) return { ok: false as const, error: "No hay filas que importar." };

  // Glosario v2, mejora 2: en una cuenta cerrada solo entran las filas con fecha igual o
  // anterior a su cierre (se listan aparte, con aviso). Las posteriores no se importan y se
  // listan con su motivo. El resto del archivo entra igual.
  const rechazados: FilaListada[] = [];
  const conAviso: FilaListada[] = [];
  const cuenta = (await cargarCuentasConCierre(supabase, [cuenta_id])).get(cuenta_id);
  if (cuenta && !cuenta.activa) {
    const admitidas: FilaImportar[] = [];
    for (const f of filas) {
      const motivo = motivoRechazoCorto(cuenta, f.fecha);
      if (motivo) rechazados.push(resumenFila(f, motivo));
      else {
        admitidas.push(f);
        conAviso.push(resumenFila(f, `${nombreCuenta(cuenta)} está cerrada; el movimiento es anterior a su cierre`));
      }
    }
    filas = admitidas;
    if (filas.length === 0) {
      return {
        ok: true as const,
        importados: 0,
        conciliados: 0,
        operaciones: 0,
        inversionesNuevas: 0,
        rechazados,
        conAviso,
      };
    }
  }

  // Toda la importación ocurre dentro de una única función de Postgres (migración 0020),
  // que se ejecuta en una sola transacción: o entran todos los movimientos, sus
  // conciliaciones y el saldo, o no entra nada. Antes eran escrituras sueltas desde aquí y
  // un fallo a mitad dejaba movimientos insertados con el saldo sin actualizar.
  // Marca de tiempo para encontrar después los movimientos que crea esta importación y
  // ponerles las etiquetas con patrón. Se toma un segundo antes por si el reloj del servidor
  // de la base de datos va ligeramente por detrás del de esta función.
  const inicioImportacion = new Date(Date.now() - 1000).toISOString();

  const { data, error } = await supabase.rpc("importar_movimientos", {
    p_cuenta_id: cuenta_id,
    p_filas: filas.map((fila) => ({
      fecha: fila.fecha,
      descripcion: fila.descripcion,
      importe: fila.importe,
      tipo: fila.tipo,
      categoria_id: fila.categoria_id,
      previsto_id: fila.previstoId ?? null,
      isin: fila.isin ?? null,
      participaciones: fila.participaciones ?? null,
      precio: fila.precio ?? null,
      comision: fila.comision ?? null,
      nombre_activo: fila.nombreActivo ?? null,
      tipo_activo: fila.tipoActivo ?? null,
      iban_contraparte: fila.ibanContraparte ?? null,
    })),
  });

  if (error) {
    console.error("importarMovimientos", error);
    return { ok: false as const, error: error.message };
  }

  const resultado = data as {
    importados: number;
    conciliados: number;
    operaciones: number;
    inversiones_nuevas: number;
    saldo: number;
  };

  // Etiquetas con patrón: solo a lo que acaba de entrar. Misma lógica de "mejora, no
  // contrato" que el aprendizaje de reglas de abajo.
  try {
    const { data: nuevos } = await supabase
      .from("movimientos")
      .select("id, descripcion, categoria_id, inmueble_id")
      .eq("cuenta_id", cuenta_id)
      .gte("created_at", inicioImportacion)
      .throwOnError();
    await etiquetarPorReglas(supabase, user.id, nuevos ?? []);
    // Tanda 18: las categorías ya aprendidas de un inmueble lo vinculan solo.
    await vincularInmueblesPorCategoria(supabase, nuevos ?? []);
  } catch (e) {
    console.error("importarMovimientos: etiquetarPorReglas / inmuebles", e);
  }

  // El aprendizaje de reglas es una mejora, no parte del contrato de la importación: los
  // movimientos ya se han guardado de forma atómica arriba, así que un fallo aquí se
  // registra pero no debe convertir una importación que sí funcionó en un {ok:false}
  // engañoso. Se deja fuera de la transacción justo por eso.
  for (const fila of filas) {
    if (fila.categoria_id) {
      try {
        await reforzarRegla(supabase, user.id, fila.descripcion, fila.categoria_id);
      } catch (e) {
        console.error("importarMovimientos: reforzarRegla", e);
      }
    }
  }

  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/home");
  if (resultado.conciliados > 0) {
    revalidatePath("/prevision");
    revalidatePath("/prevision/previstos");
  }
  if (resultado.operaciones > 0) {
    revalidatePath("/inversiones");
    revalidatePath("/informes");
    revalidatePath("/planificador");
  }

  return {
    ok: true as const,
    importados: resultado.importados,
    conciliados: resultado.conciliados,
    operaciones: resultado.operaciones,
    inversionesNuevas: resultado.inversiones_nuevas,
    rechazados,
    conAviso,
  };
}

export async function importarTraspasos(cuentaId: string, filasArchivo: FilaTraspasoImportar[]) {
  let filas = filasArchivo;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false as const, error: "No autenticado." };
  if (filas.length === 0) return { ok: false as const, error: "No hay traspasos que importar." };

  // Glosario v2, mejora 2: un traspaso con una cuenta cerrada (esta o la otra) solo entra si
  // su fecha es igual o anterior al cierre, y se lista como situación anómala. Si es
  // posterior, no se importa y se lista con su motivo. El resto del archivo entra igual.
  const cuentas = await cargarCuentasConCierre(supabase, [cuentaId, ...filas.map((f) => f.cuentaContraparteId)]);
  const rechazados: FilaListada[] = [];
  const conAviso: FilaListada[] = [];
  filas = filas.filter((f) => {
    const implicadas = [cuentas.get(cuentaId), cuentas.get(f.cuentaContraparteId)].filter(
      (c): c is NonNullable<typeof c> => Boolean(c)
    );
    for (const c of implicadas) {
      const motivo = motivoRechazoCorto(c, f.fecha);
      if (motivo) {
        rechazados.push(resumenFila(f, `${nombreCuenta(c)}: ${motivo}`));
        return false;
      }
    }
    const cerradas = implicadas.filter((c) => clasificarFecha(c, f.fecha) === "antes_del_cierre");
    if (cerradas.length > 0) {
      conAviso.push(
        resumenFila(
          f,
          `situación anómala: traspaso con ${cerradas.map(nombreCuenta).join(" y ")}, cerrada; es anterior a su cierre`
        )
      );
    }
    return true;
  });
  if (filas.length === 0) return { ok: true as const, importados: 0, rechazados, conAviso };

  // Igual que arriba: las dos filas de cada traspaso y los saldos de ambas cuentas entran
  // en una sola transacción, para que nunca quede medio traspaso registrado.
  const { data, error } = await supabase.rpc("importar_traspasos", {
    p_cuenta_id: cuentaId,
    p_filas: filas.map((fila) => ({
      fecha: fila.fecha,
      descripcion: fila.descripcion,
      importe: fila.importe,
      categoria_id: fila.categoria_id,
      cuenta_contraparte_id: fila.cuentaContraparteId,
    })),
  });

  if (error) {
    console.error("importarTraspasos", error);
    return { ok: false as const, error: error.message };
  }

  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/home");

  return { ok: true as const, importados: (data as { importados: number }).importados, rechazados, conAviso };
}
