"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sugerirCategoria } from "@/lib/categorizacion";
import { reforzarRegla } from "@/lib/reglas";
import { registrarTraspaso } from "@/lib/traspasos";
import { reconstruirSaldo } from "@/lib/saldos";
import { etiquetarPorReglas } from "@/lib/etiquetasServidor";
import { vincularInmueblesPorCategoria } from "@/lib/inmueblesServidor";
import { mensajeParaUsuario } from "@/lib/errores";
import { formatMoneda } from "@/lib/formato";
import { clasificarFecha, fechaLegible, motivoRechazo, nombreCuenta } from "@/lib/cuentasCerradas";
import { cargarCuentasConCierre } from "@/lib/cuentasCerradasServidor";

// `aviso`: la operación se ha guardado, pero hay algo que el usuario debe saber (p. ej. que
// la cuenta está cerrada y el movimiento es anterior a su cierre).
export type ResultadoAccion = { ok: true; aviso?: string } | { ok: false; error: string };

export async function actualizarCategoriaMovimiento(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const id = formData.get("id") as string;
  const descripcion = formData.get("descripcion") as string;
  const categoria_id = (formData.get("categoria_id") as string) || null;

  // Glosario: los traspasos y los movimientos de inversión (aportación/rescate) no se
  // categorizan nunca. Si el movimiento tenía un traspaso recomendado y el usuario le pone
  // categoría, está diciendo que no era un traspaso: la recomendación se descarta.
  const { data: movimiento } = await supabase
    .from("movimientos")
    .select("tipo, inmueble_id")
    .eq("id", id)
    .maybeSingle();

  if (!movimiento || movimiento.tipo === "traspaso" || movimiento.tipo === "inversion") return;

  await supabase
    .from("movimientos")
    .update({ categoria_id, ...(categoria_id ? { traspaso_sugerido_cuenta_id: null } : {}) })
    .eq("id", id)
    .throwOnError();

  // El aprendizaje de la regla es una mejora, no parte del contrato de este cambio:
  // la categoría del movimiento ya se ha guardado arriba, así que un fallo aquí se
  // registra pero no debe convertirse en una pantalla de error para algo que sí
  // funcionó.
  if (categoria_id) {
    try {
      await reforzarRegla(supabase, user.id, descripcion, categoria_id);
    } catch (e) {
      console.error("actualizarCategoriaMovimiento: reforzarRegla", e);
    }
    // Tanda 18: si esta categoría ya es de un inmueble, el movimiento se vincula solo.
    try {
      await vincularInmueblesPorCategoria(supabase, [{ id, categoria_id, inmueble_id: movimiento?.inmueble_id }]);
    } catch (e) {
      console.error("actualizarCategoriaMovimiento: vincularInmueblesPorCategoria", e);
    }
  }

  revalidatePath("/movimientos");
}

export async function crearMovimiento(formData: FormData): Promise<ResultadoAccion> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Sesión caducada." };

  const cuenta_id = formData.get("cuenta_id") as string;
  const fecha = formData.get("fecha") as string;
  const descripcion = formData.get("descripcion") as string;
  const tipo = formData.get("tipo") as string;
  const importeInput = Number(formData.get("importe") ?? 0);
  const importe = tipo === "gasto" ? -Math.abs(importeInput) : Math.abs(importeInput);

  let categoria_id = (formData.get("categoria_id") as string) || null;
  // Tanda 18: inmueble elegido en el formulario. RLS de inmuebles ya impide ver los ajenos,
  // pero el id llega del cliente: se comprueba que sea uno propio antes de guardarlo.
  let inmueble_id = (formData.get("inmueble_id") as string) || null;
  if (inmueble_id) {
    const { data: propio } = await supabase.from("inmuebles").select("id").eq("id", inmueble_id).maybeSingle();
    if (!propio) inmueble_id = null;
  }

  const { data: reglas } = await supabase
    .from("reglas_categorizacion")
    .select("patron_descripcion, categoria_id, veces_usada")
    .eq("usuario_id", user.id);

  if (!categoria_id) {
    categoria_id = sugerirCategoria(descripcion, reglas ?? []);
  }

  // Glosario v2, mejora 2: en una cuenta cerrada solo entran movimientos con fecha igual o
  // anterior a su cierre, y con aviso. La base de datos lo impone igualmente; aquí se da el
  // motivo antes de intentarlo.
  const cuenta = (await cargarCuentasConCierre(supabase, [cuenta_id])).get(cuenta_id);
  if (cuenta) {
    const rechazo = motivoRechazo(cuenta, fecha, "movimientos");
    if (rechazo) return { ok: false, error: rechazo };
  }
  const { data: creado, error: errorAlta } = await supabase
    .from("movimientos")
    .insert({
      usuario_id: user.id,
      cuenta_id,
      fecha,
      descripcion,
      importe,
      tipo,
      categoria_id,
      inmueble_id,
      origen: "manual",
      moneda: "EUR",
    })
    .select("id")
    .single();
  if (errorAlta || !creado) return { ok: false, error: mensajeParaUsuario(errorAlta, "No se ha podido guardar el movimiento.") };

  // Las etiquetas con patrón, igual que al importar. Como el aprendizaje de reglas de abajo,
  // es una mejora: si falla, el movimiento ya está guardado.
  try {
    await etiquetarPorReglas(supabase, user.id, [{ id: creado.id, descripcion }]);
  } catch (e) {
    console.error("crearMovimiento: etiquetarPorReglas", e);
  }
  try {
    await vincularInmueblesPorCategoria(supabase, [{ id: creado.id, categoria_id, inmueble_id }]);
  } catch (e) {
    console.error("crearMovimiento: vincularInmueblesPorCategoria", e);
  }

  // El saldo se reconstruye desde saldo_inicial + movimientos en vez de sumarle el importe
  // al valor anterior: si una operación previa dejó la cuenta descuadrada, esta la repara.
  const saldo = await reconstruirSaldo(supabase, cuenta_id);

  // El aprendizaje de la regla es una mejora, no parte del contrato de esta alta: el
  // movimiento y el saldo ya se han guardado arriba, así que un fallo aquí se
  // registra pero no debe convertirse en una pantalla de error para algo que sí
  // funcionó.
  if (categoria_id) {
    try {
      await reforzarRegla(supabase, user.id, descripcion, categoria_id);
    } catch (e) {
      console.error("crearMovimiento: reforzarRegla", e);
    }
  }

  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/home");
  if (cuenta && clasificarFecha(cuenta, fecha) === "antes_del_cierre") {
    return {
      ok: true,
      aviso: `La cuenta ${nombreCuenta(cuenta)} está cerrada desde el ${fechaLegible(cuenta.fechaCierre!)}. El movimiento se ha guardado (es anterior al cierre) y su saldo calculado queda en ${formatMoneda(saldo)}. No se regulariza nada más.`,
    };
  }
  return { ok: true };
}

const AVISO_PROPIEDAD =
  "No es un traspaso: las dos cuentas no tienen la misma propiedad. Entre una cuenta personal y una conjunta el dinero sale como gasto de una y entra como ingreso en la otra, y cada uno lleva su categoría.";

type SupabaseCliente = Awaited<ReturnType<typeof createClient>>;

async function ambitosDe(supabase: SupabaseCliente, cuentaIds: string[]) {
  const { data } = await supabase.from("cuentas").select("id, ambito").in("id", cuentaIds);
  return new Map((data ?? []).map((c) => [c.id as string, (c.ambito as string) ?? "personal"]));
}

// Glosario v2, mejora 2: un traspaso con una cuenta cerrada (origen o destino) solo se admite
// si su fecha es igual o anterior al cierre, y con aviso de situación anómala. Con fecha
// posterior, error: hay que reabrirla. La base de datos también lo impone; aquí se da el
// motivo antes de intentarlo. Las fechas son las de cada pata.
async function revisarCuentasCerradas(
  supabase: SupabaseCliente,
  patas: { cuentaId: string; fecha: string | null }[]
): Promise<{ error: string } | { aviso: string | null }> {
  const cuentas = await cargarCuentasConCierre(
    supabase,
    patas.map((p) => p.cuentaId)
  );
  const cerradas: string[] = [];
  for (const pata of patas) {
    const cuenta = cuentas.get(pata.cuentaId);
    if (!cuenta || cuenta.activa) continue;
    const rechazo = motivoRechazo(cuenta, pata.fecha, "traspasos");
    if (rechazo) return { error: rechazo };
    cerradas.push(`${nombreCuenta(cuenta)} (cerrada desde el ${fechaLegible(cuenta.fechaCierre!)})`);
  }
  if (cerradas.length === 0) return { aviso: null };
  return {
    aviso: `Situación anómala: el traspaso se ha guardado con una cuenta cerrada — ${cerradas.join(", ")}. Es anterior al cierre, por eso se admite; revisa que sea correcto.`,
  };
}

export async function crearTraspaso(formData: FormData): Promise<ResultadoAccion> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Sesión caducada." };

  const cuenta_origen_id = formData.get("cuenta_origen_id") as string;
  const cuenta_destino_id = formData.get("cuenta_destino_id") as string;
  const fecha = formData.get("fecha") as string;
  const importe = Math.abs(Number(formData.get("importe") ?? 0));
  const descripcionInput = (formData.get("descripcion") as string) || "";

  if (!cuenta_origen_id || !cuenta_destino_id || cuenta_origen_id === cuenta_destino_id || importe <= 0) {
    return { ok: false, error: "Elige dos cuentas distintas y un importe mayor que cero." };
  }

  const revision = await revisarCuentasCerradas(supabase, [
    { cuentaId: cuenta_origen_id, fecha },
    { cuentaId: cuenta_destino_id, fecha },
  ]);
  if ("error" in revision) return { ok: false, error: revision.error };
  const ambitos = await ambitosDe(supabase, [cuenta_origen_id, cuenta_destino_id]);
  if (ambitos.get(cuenta_origen_id) !== ambitos.get(cuenta_destino_id)) {
    return { ok: false, error: AVISO_PROPIEDAD };
  }

  const [{ data: origen }, { data: destino }] = await Promise.all([
    supabase.from("cuentas").select("saldo_actual, nombre").eq("id", cuenta_origen_id).single().throwOnError(),
    supabase.from("cuentas").select("saldo_actual, nombre").eq("id", cuenta_destino_id).single().throwOnError(),
  ]);

  await registrarTraspaso(supabase, user.id, {
    cuentaOrigenId: cuenta_origen_id,
    cuentaDestinoId: cuenta_destino_id,
    fecha,
    importe,
    descripcionOrigen: descripcionInput || `Traspaso a ${destino.nombre}`,
    descripcionDestino: descripcionInput || `Traspaso desde ${origen.nombre}`,
    origenMovimiento: "manual",
    // Glosario: los traspasos no se categorizan.
    categoriaId: null,
  });

  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/home");
  return revision.aviso ? { ok: true, aviso: revision.aviso } : { ok: true };
}

// Une dos movimientos ya existentes como las dos patas de un traspaso. Solo cambia su tipo,
// nunca los saldos (ya estaban sumados). Glosario: solo hay traspaso entre cuentas de la
// misma propiedad, y un traspaso no lleva categoría.
async function vincularPar(
  supabase: SupabaseCliente,
  movimientoId: string,
  contraparteId: string
): Promise<ResultadoAccion> {
  if (!movimientoId || !contraparteId || movimientoId === contraparteId) {
    return { ok: false, error: "Elige el otro movimiento del traspaso." };
  }

  const { data: filas } = await supabase
    .from("movimientos")
    .select("id, cuenta_id, tipo, importe, fecha")
    .in("id", [movimientoId, contraparteId]);

  if (!filas || filas.length !== 2) return { ok: false, error: "No se encuentran los dos movimientos." };
  if (filas.some((f) => f.tipo === "traspaso" || f.tipo === "inversion")) {
    return { ok: false, error: "Uno de los dos ya es un traspaso o un movimiento de inversión." };
  }
  if (filas[0].cuenta_id === filas[1].cuenta_id) {
    return { ok: false, error: "Las dos patas de un traspaso tienen que estar en cuentas distintas." };
  }
  if (Math.sign(Number(filas[0].importe)) === Math.sign(Number(filas[1].importe))) {
    return { ok: false, error: "Una pata tiene que ser una salida y la otra una entrada." };
  }
  const revision = await revisarCuentasCerradas(
    supabase,
    filas.map((f) => ({ cuentaId: f.cuenta_id as string, fecha: f.fecha as string }))
  );
  if ("error" in revision) return { ok: false, error: revision.error };
  const ambitos = await ambitosDe(supabase, [filas[0].cuenta_id, filas[1].cuenta_id]);
  if (ambitos.get(filas[0].cuenta_id) !== ambitos.get(filas[1].cuenta_id)) {
    return { ok: false, error: AVISO_PROPIEDAD };
  }

  const traspaso_grupo_id = crypto.randomUUID();
  await Promise.all(
    filas.map((f) =>
      supabase
        .from("movimientos")
        .update({
          tipo: "traspaso",
          traspaso_grupo_id,
          tipo_original: f.tipo,
          categoria_id: null,
          traspaso_sugerido_cuenta_id: null,
        })
        .eq("id", f.id)
        .throwOnError()
    )
  );
  return revision.aviso ? { ok: true, aviso: revision.aviso } : { ok: true };
}

export async function vincularComoTraspaso(formData: FormData): Promise<ResultadoAccion> {
  const supabase = await createClient();
  const resultado = await vincularPar(
    supabase,
    formData.get("movimiento_id") as string,
    formData.get("movimiento_contraparte_id") as string
  );
  revalidatePath("/movimientos");
  revalidatePath("/home");
  return resultado;
}

// Busca en `cuentaId` la otra pata de `movimiento`: mismo importe con signo contrario,
// hasta 3 días de distancia, que no sea ya traspaso ni inversión. Solo vale si hay
// exactamente un candidato; con varios, decide el usuario eligiendo el movimiento.
async function buscarContraparte(
  supabase: SupabaseCliente,
  movimiento: { id: string; fecha: string; importe: number },
  cuentaId: string
) {
  const fecha = new Date(movimiento.fecha);
  const desde = new Date(fecha.getTime() - 3 * 86400000).toISOString().slice(0, 10);
  const hasta = new Date(fecha.getTime() + 3 * 86400000).toISOString().slice(0, 10);
  const { data } = await supabase
    .from("movimientos")
    .select("id")
    .eq("cuenta_id", cuentaId)
    .eq("importe", -Number(movimiento.importe))
    .in("tipo", ["gasto", "ingreso"])
    .gte("fecha", desde)
    .lte("fecha", hasta);
  return data ?? [];
}

// Marcar un movimiento como traspaso eligiendo la otra cuenta (glosario). Si en esa cuenta
// hay una única pata posible, se emparejan. No se inventa la otra pata: la importación
// tiene que cuadrar exacta, y crearla a mano duplicaría el movimiento cuando se importe el
// extracto de esa cuenta.
export async function marcarComoTraspasoConCuenta(formData: FormData): Promise<ResultadoAccion> {
  const supabase = await createClient();
  const movimientoId = formData.get("movimiento_id") as string;
  const cuentaId = formData.get("cuenta_id") as string;
  if (!movimientoId || !cuentaId) return { ok: false, error: "Elige la otra cuenta del traspaso." };

  const { data: mov } = await supabase
    .from("movimientos")
    .select("id, fecha, importe, cuenta_id")
    .eq("id", movimientoId)
    .maybeSingle();
  if (!mov) return { ok: false, error: "No se encuentra el movimiento." };
  if (mov.cuenta_id === cuentaId) return { ok: false, error: "La otra cuenta tiene que ser distinta." };

  // Glosario v2, mejora 2: aquí la otra pata se busca sola, y las cuentas cerradas quedan
  // siempre fuera del emparejamiento automático (aunque el movimiento sea anterior al
  // cierre). Con una cuenta cerrada el traspaso solo se crea a mano.
  const cuentasPar = await cargarCuentasConCierre(supabase, [mov.cuenta_id, cuentaId]);
  const cerrada = [...cuentasPar.values()].find((c) => !c.activa);
  if (cerrada) {
    return {
      ok: false,
      error: `La cuenta ${nombreCuenta(cerrada)} está cerrada: no se le busca pareja automáticamente. Si el traspaso es anterior a su cierre, regístralo a mano con «Nuevo traspaso».`,
    };
  }
  const ambitos = await ambitosDe(supabase, [mov.cuenta_id, cuentaId]);
  if (ambitos.get(mov.cuenta_id) !== ambitos.get(cuentaId)) return { ok: false, error: AVISO_PROPIEDAD };

  const candidatos = await buscarContraparte(supabase, mov, cuentaId);
  if (candidatos.length === 0) {
    return {
      ok: false,
      error:
        "En esa cuenta no hay un movimiento del mismo importe con signo contrario en ±3 días. Importa su extracto (o da de alta la otra pata) y vuelve a marcarlo.",
    };
  }
  if (candidatos.length > 1) {
    return {
      ok: false,
      error: "En esa cuenta hay varios movimientos que podrían ser la otra pata: elige el movimiento concreto en «¿Es un traspaso?».",
    };
  }

  const resultado = await vincularPar(supabase, mov.id, candidatos[0].id);
  revalidatePath("/movimientos");
  revalidatePath("/home");
  return resultado;
}

// Aceptar la recomendación de traspaso que dejó la importación al reconocer el IBAN de una
// cuenta propia. Hasta que el usuario acepta, el movimiento sigue sin categorizar.
export async function aceptarTraspasoSugerido(formData: FormData): Promise<ResultadoAccion> {
  const supabase = await createClient();
  const movimientoId = formData.get("movimiento_id") as string;
  const { data: mov } = await supabase
    .from("movimientos")
    .select("traspaso_sugerido_cuenta_id")
    .eq("id", movimientoId)
    .maybeSingle();
  if (!mov?.traspaso_sugerido_cuenta_id) return { ok: false, error: "Este movimiento ya no tiene recomendación." };
  const fd = new FormData();
  fd.set("movimiento_id", movimientoId);
  fd.set("cuenta_id", mov.traspaso_sugerido_cuenta_id);
  return marcarComoTraspasoConCuenta(fd);
}

// Rechazar la recomendación: el movimiento se queda como gasto/ingreso pendiente de categoría.
export async function descartarTraspasoSugerido(formData: FormData) {
  const supabase = await createClient();
  await supabase
    .from("movimientos")
    .update({ traspaso_sugerido_cuenta_id: null })
    .eq("id", formData.get("movimiento_id") as string)
    .throwOnError();
  revalidatePath("/movimientos");
}

export async function eliminarTraspaso(formData: FormData) {
  const supabase = await createClient();
  const traspaso_grupo_id = formData.get("traspaso_grupo_id") as string;

  const { data: filas } = await supabase
    .from("movimientos")
    .select("id, cuenta_id, importe, tipo_original")
    .eq("traspaso_grupo_id", traspaso_grupo_id);

  if (!filas || filas.length === 0) return;

  // Si viene de vincular dos movimientos ya existentes, no se tocó ningún saldo al
  // crearlo (tipo_original queda guardado) — desvincular tampoco debe tocarlo, solo
  // devuelve cada fila a su tipo original. Si es un traspaso creado de cero (el botón
  // "Nuevo traspaso"), sí hay que borrar las filas y revertir el saldo que se sumó.
  const esVinculado = filas.every((f) => f.tipo_original !== null);

  if (esVinculado) {
    await Promise.all(
      filas.map((f) =>
        supabase
          .from("movimientos")
          .update({ tipo: f.tipo_original, tipo_original: null, traspaso_grupo_id: null })
          .eq("id", f.id)
          .throwOnError()
      )
    );
  } else {
    await supabase.from("movimientos").delete().eq("traspaso_grupo_id", traspaso_grupo_id).throwOnError();

    for (const cuentaId of new Set(filas.map((f) => f.cuenta_id))) {
      await reconstruirSaldo(supabase, cuentaId);
    }
  }

  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/home");
}

export async function eliminarMovimiento(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  // Se lee el movimiento (con throwOnError) ANTES de borrarlo: si esta lectura
  // fallara, abortar aquí es mejor que borrar el movimiento y dejar el saldo de la
  // cuenta sin revertir en silencio.
  const { data: movimiento } = await supabase
    .from("movimientos")
    .select("cuenta_id, importe")
    .eq("id", id)
    .single()
    .throwOnError();

  await supabase.from("movimientos").delete().eq("id", id).throwOnError();

  await reconstruirSaldo(supabase, movimiento.cuenta_id);

  revalidatePath("/movimientos");
  revalidatePath("/cuentas");
  revalidatePath("/home");
}

// Tanda 16: reparte (o deja de repartir) un movimiento entre varios meses en los informes.
// No toca el saldo ni el movimiento: solo cómo cuenta mes a mes. Ver lib/prorrateo.ts.
export async function actualizarProrrateo(movimientoId: string, meses: number | null) {
  const supabase = await createClient();
  const valor = meses !== null && Number.isInteger(meses) && meses >= 2 && meses <= 36 ? meses : null;
  await supabase.from("movimientos").update({ prorrateo_meses: valor }).eq("id", movimientoId).throwOnError();
  revalidatePath("/movimientos");
  revalidatePath("/informes");
  revalidatePath("/home");
}

// Tanda 18: vincular un movimiento a un inmueble (o quitarlo, con null). El id llega del
// cliente, así que se comprueba que el inmueble sea del usuario antes de guardarlo.
export async function actualizarInmuebleMovimiento(movimientoId: string, inmuebleId: string | null) {
  const supabase = await createClient();
  if (inmuebleId) {
    const { data: propio } = await supabase.from("inmuebles").select("id").eq("id", inmuebleId).maybeSingle();
    if (!propio) return;
  }
  await supabase.from("movimientos").update({ inmueble_id: inmuebleId }).eq("id", movimientoId).throwOnError();
  revalidatePath("/movimientos");
  revalidatePath("/inmuebles");
  if (inmuebleId) revalidatePath(`/inmuebles/${inmuebleId}`);
}

// Glosario v2, mejora 4: marca del movimiento para la previsión (como su categoría, no se
// repite, sí se repite). Solo afecta a lo que se proyecta al futuro.
export async function actualizarRepeticionMovimiento(movimientoId: string, repeticion: string) {
  if (!["categoria", "no_se_repite", "se_repite"].includes(repeticion)) return;
  const supabase = await createClient();
  await supabase.from("movimientos").update({ repeticion }).eq("id", movimientoId).throwOnError();
  revalidatePath("/movimientos");
  revalidatePath("/prevision");
}
