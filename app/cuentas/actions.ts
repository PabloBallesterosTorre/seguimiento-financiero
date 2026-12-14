"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { reconstruirSaldo } from "@/lib/saldos";
import { normalizarIbanOpcional, validarCuenta } from "@/lib/cuentas";
import { mensajeParaUsuario } from "@/lib/errores";

// Datos descriptivos de la cuenta. Deliberadamente NO incluye el saldo: editar una
// cuenta (para corregir el nombre, añadir el IBAN o marcarla como remunerada) no debe
// poder reescribir su saldo. Antes sí lo hacía, y bastaba con que el campo del
// formulario llevara un valor distinto al real para desacoplar el saldo de sus
// movimientos de forma silenciosa y permanente. El saldo solo se fija al crear la
// cuenta (saldo inicial) y se reconstruye con `recalcularSaldoCuenta`.
function leerCamposCuenta(formData: FormData) {
  const es_remunerada = formData.get("es_remunerada") === "on";
  const tipoInteresRaw = formData.get("tipo_interes") as string;
  const periodicidadRaw = formData.get("periodicidad_pago_interes") as string;
  const ambito = (formData.get("ambito") as string) || "personal";
  const sin_iban = formData.get("sin_iban") === "on";
  const otroPropietario = ((formData.get("otro_propietario") as string) ?? "").trim();

  return {
    // El banco se elige del apartado Bancos (glosario v2, mejora 1). El nombre del banco que
    // se guarda en la cuenta lo copia la base de datos desde aquí.
    banco_id: ((formData.get("banco_id") as string) || "").trim() || null,
    nombre: formData.get("nombre") as string,
    tipo: formData.get("tipo") as string,
    ambito,
    // Sin IBAN propio no se guarda ninguno, aunque el campo traiga algo escrito.
    iban: sin_iban ? null : normalizarIbanOpcional(formData.get("iban") as string),
    sin_iban,
    // El otro propietario solo tiene sentido en una conjunta (glosario, punto 7).
    otro_propietario: ambito === "conjunto" && otroPropietario ? otroPropietario : null,
    es_remunerada,
    tipo_interes: es_remunerada && tipoInteresRaw ? Number(tipoInteresRaw) : null,
    periodicidad_pago_interes: es_remunerada && periodicidadRaw ? periodicidadRaw : null,
  };
}

export type ResultadoCuenta = { ok: true } | { ok: false; error: string };

export async function crearCuenta(formData: FormData): Promise<ResultadoCuenta> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "No autenticado." };

  const campos = leerCamposCuenta(formData);
  const error = validarCuenta(campos);
  if (error) return { ok: false, error };

  // El saldo tecleado al dar de alta la cuenta es su saldo ANTES del primer movimiento
  // que se registre: se guarda en las dos columnas porque, sin movimientos todavía,
  // ambos coinciden. A partir de ahí `saldo_inicial` queda fijo y solo `saldo_actual`
  // se mueve, lo que permite comprobar en cualquier momento que uno se deduce del otro.
  const saldoInicial = Number(formData.get("saldo_actual") ?? 0);

  const { error: errorAlta } = await supabase.from("cuentas").insert({
    usuario_id: user.id,
    ...campos,
    saldo_inicial: saldoInicial,
    saldo_actual: saldoInicial,
    moneda: "EUR",
    activa: true,
  });
  if (errorAlta) return { ok: false, error: mensajeParaUsuario(errorAlta, "No se ha podido crear la cuenta.") };

  revalidatePath("/cuentas");
  revalidatePath("/home");
  return { ok: true };
}

export async function actualizarCuenta(formData: FormData): Promise<ResultadoCuenta> {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  // El nombre y el tipo no se cambian (decisión de Pablo, glosario v2): se toman los que ya
  // tiene la cuenta, solo para validar el resto, y no se envían en la actualización.
  const { data: actual } = await supabase.from("cuentas").select("tipo").eq("id", id).maybeSingle();
  if (!actual) return { ok: false, error: "No se encuentra la cuenta." };
  const { nombre: _nombre, tipo: _tipo, ...editables } = leerCamposCuenta(formData);
  void _nombre;
  void _tipo;
  const error = validarCuenta({ ...editables, tipo: actual.tipo as string });
  if (error) return { ok: false, error };

  const { error: errorCambio } = await supabase.from("cuentas").update(editables).eq("id", id);
  if (errorCambio) return { ok: false, error: mensajeParaUsuario(errorCambio, "No se ha podido guardar la cuenta.") };

  revalidatePath("/cuentas");
  revalidatePath(`/cuentas/${id}`);
  revalidatePath("/home");
  revalidatePath("/movimientos");
  return { ok: true };
}

// Reconstruye el saldo de una cuenta a partir de su saldo inicial más todos sus
// movimientos, que es la única fuente de verdad verificable. Repara el desfase que
// deja cualquier operación que se quedó a medias sin tener que tocar la base de datos a
// mano. La importación ya no puede provocarlo (es atómica desde la migración 0020), pero
// sigue siendo la reparación para un descuadre heredado o para cualquier escritura suelta
// que falle a mitad.
export async function recalcularSaldoCuenta(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  if (!id) return;

  await reconstruirSaldo(supabase, id);

  revalidatePath("/cuentas");
  revalidatePath("/home");
  revalidatePath("/informes");
  revalidatePath("/planificador");
}

// Estado de la cuenta: abierta o cerrada (glosario v2, mejora 2). Las cuentas no se
// eliminan. Solo se cierra a mano, desde su ficha, y la base de datos comprueba las
// condiciones (saldo a cero y ninguna deuda pagándose desde ella): así no hay forma de
// saltárselas. Reabrir no tiene condiciones.
export async function cambiarEstadoCuenta(formData: FormData): Promise<ResultadoCuenta> {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const estado = formData.get("estado") as string;
  if (!id || (estado !== "abierta" && estado !== "cerrada")) return { ok: false, error: "Estado no válido." };

  const { error } = await supabase.from("cuentas").update({ activa: estado === "abierta" }).eq("id", id);
  if (error) return { ok: false, error: mensajeParaUsuario(error, "No se ha podido cambiar el estado de la cuenta.") };

  revalidatePath("/cuentas");
  revalidatePath(`/cuentas/${id}`);
  revalidatePath("/movimientos");
  revalidatePath("/home");
  return { ok: true };
}

// Incluir o excluir una cuenta de los informes desde la propia pantalla de Cuentas.
// El estado vivía solo en Configuración, escondido, siendo algo que cambia lo que se ve
// en la Home, en Informes, en Previsión y en el Planificador (auditoría, tanda 11).
export async function alternarExclusionInformes(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const id = formData.get("id") as string;

  const { data: config } = await supabase
    .from("configuracion_usuario")
    .select("cuentas_excluidas_informes")
    .eq("usuario_id", user.id)
    .maybeSingle();

  const actuales: string[] = config?.cuentas_excluidas_informes ?? [];
  const siguientes = actuales.includes(id) ? actuales.filter((c) => c !== id) : [...actuales, id];

  await supabase
    .from("configuracion_usuario")
    .upsert({ usuario_id: user.id, cuentas_excluidas_informes: siguientes }, { onConflict: "usuario_id" })
    .throwOnError();

  // Todas las pantallas que filtran por cuenta dependen de esto.
  revalidatePath("/cuentas");
  revalidatePath("/home");
  revalidatePath("/informes");
  revalidatePath("/prevision");
  revalidatePath("/planificador");
  revalidatePath("/configuracion");
}

// Glosario v2, mejora 5: marcar o desmarcar una cuenta como de "caprichos" (su dinero es el
// fondo de las metas de compra). Solo a mano, desde la ficha. Al desmarcar, la pantalla
// avisa antes de que ese dinero deja de contar para caprichos.
export async function marcarCuentaCaprichos(formData: FormData): Promise<ResultadoCuenta> {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const valor = formData.get("es_caprichos") === "true";
  if (!id) return { ok: false, error: "Falta la cuenta." };
  if (valor) {
    const { data: cuenta } = await supabase.from("cuentas").select("activa").eq("id", id).maybeSingle();
    if (cuenta?.activa === false) return { ok: false, error: "La cuenta está cerrada: no se puede marcar como de caprichos." };
  }
  const { error } = await supabase.from("cuentas").update({ es_caprichos: valor }).eq("id", id);
  if (error) return { ok: false, error: mensajeParaUsuario(error, "No se ha podido cambiar la cuenta.") };
  revalidatePath(`/cuentas/${id}`);
  revalidatePath("/cuentas");
  revalidatePath("/metas");
  revalidatePath("/home");
  revalidatePath("/informes");
  return { ok: true };
}
