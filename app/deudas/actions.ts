"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { mensajeParaUsuario } from "@/lib/errores";
import { calcularCuota, simularAmortizacion, type Recurrencia, type TipoReduccion } from "@/lib/amortizacion";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type ResultadoDeuda = { ok: true } | { ok: false; error: string };

// Glosario v2: la deuda tiene su propio selector Personal / Conjunta, que tiene que coincidir
// con el de su cuenta de pago, y no puede pagarse desde una cuenta cerrada. La base de datos
// también lo comprueba; aquí se mira antes para no dejar a medias el alta (categoría creada
// sin deuda).
async function validarCuentaDeuda(
  supabase: SupabaseServerClient,
  cuentaId: string | null,
  ambito: string
): Promise<string | null> {
  if (!cuentaId) return null;
  const { data } = await supabase.from("cuentas").select("ambito, activa").eq("id", cuentaId).maybeSingle();
  if (!data) return null;
  if (data.activa === false) return "Esa cuenta está cerrada: una deuda no puede pagarse desde una cuenta cerrada.";
  if ((data.ambito ?? "personal") !== ambito) {
    return "La propiedad de la deuda no coincide con la de su cuenta de pago: tienen que ser iguales.";
  }
  return null;
}

export async function crearDeuda(formData: FormData): Promise<ResultadoDeuda> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Sesión caducada." };

  const tipo = formData.get("tipo") as string;
  const nombre = formData.get("nombre") as string;
  const capital_inicial = Number(formData.get("capital_inicial") ?? 0);
  const capitalPendienteRaw = formData.get("capital_pendiente") as string;
  const capital_pendiente = capitalPendienteRaw ? Number(capitalPendienteRaw) : capital_inicial;
  const cuota = Number(formData.get("cuota") ?? 0);
  const tipoInteresRaw = formData.get("tipo_interes") as string;
  const tipo_interes = tipoInteresRaw ? Number(tipoInteresRaw) : null;
  const modalidad_interes = (formData.get("modalidad_interes") as string) || "fijo";
  const fecha_inicio = formData.get("fecha_inicio") as string;
  const fecha_fin = (formData.get("fecha_fin") as string) || null;
  const valorResidualRaw = formData.get("valor_residual") as string;
  const valor_residual = valorResidualRaw ? Number(valorResidualRaw) : null;
  // Glosario: la deuda cuelga de su cuenta de pago (de ella sale el banco).
  const cuenta_id = (formData.get("cuenta_id") as string) || null;
  const ambito = formData.get("ambito") === "conjunto" ? "conjunto" : "personal";
  const invalida = await validarCuentaDeuda(supabase, cuenta_id, ambito);
  if (invalida) return { ok: false, error: invalida };

  // Categoría de gasto propia para las cuotas de esta deuda, creada automáticamente.
  const { data: categoria } = await supabase
    .from("categorias")
    .insert({ usuario_id: user.id, nombre: `Pago ${nombre}`, es_categoria_inversion: false })
    .select("id")
    .single()
    .throwOnError();

  await supabase
    .from("deudas")
    .insert({
      usuario_id: user.id,
      tipo,
      nombre,
      capital_inicial,
      capital_pendiente,
      cuota,
      tipo_interes,
      modalidad_interes,
      ambito,
      cuenta_id,
      fecha_inicio,
      fecha_fin,
      valor_residual,
      categoria_id: categoria?.id ?? null,
      moneda: "EUR",
    })
    .throwOnError();

  // Previsión automática de la cuota, para que aparezca en el flujo de caja futuro
  // sin tener que darla de alta a mano como Movimiento previsto.
  if (categoria?.id && cuota > 0) {
    await supabase
      .from("movimientos_previstos")
      .insert({
        usuario_id: user.id,
        descripcion: `Cuota ${nombre}`,
        tipo: "gasto",
        categoria_id: categoria.id,
        importe_estimado: cuota,
        tipo_recurrencia: "recurrente",
        periodicidad: "mensual",
        fecha_inicio,
        fecha_fin,
        estado: "activo",
      })
      .throwOnError();
  }

  revalidatePath("/deudas");
  revalidatePath("/prevision");
  revalidatePath("/prevision/previstos");
  revalidatePath("/home");
  revalidatePath("/categorias");
  return { ok: true };
}

export async function eliminarDeuda(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  await supabase.from("deudas").delete().eq("id", id).throwOnError();

  revalidatePath("/deudas");
  revalidatePath("/home");
}

// Descuenta `importe` del capital pendiente de la deuda, recalcula la cuota si el
// efecto es "reducir_cuota" y actualiza la fecha de fin estimada — usado tanto al
// registrar una amortización con fecha pasada/hoy como al confirmar una planificada.
async function aplicarFilaAmortizacion(
  supabase: SupabaseServerClient,
  filaId: string,
  deudaId: string,
  importe: number,
  tipoReduccion: TipoReduccion
) {
  // .throwOnError() aquí es importante: sin él, un fallo de lectura (no solo una
  // deuda sin interés, que es un caso legítimo) caía en la misma rama de abajo y
  // marcaba la amortización como aplicada sin tocar el capital pendiente.
  const { data: deuda } = await supabase
    .from("deudas")
    .select("capital_pendiente, cuota, tipo_interes, valor_residual")
    .eq("id", deudaId)
    .single()
    .throwOnError();

  if (deuda.tipo_interes === null) {
    await supabase
      .from("amortizaciones_extra")
      .update({ aplicado: true, aplicado_en: new Date().toISOString() })
      .eq("id", filaId)
      .throwOnError();
    return;
  }

  const tasaAnual = Number(deuda.tipo_interes);
  const valorResidual = Number(deuda.valor_residual ?? 0);
  const capitalActual = Number(deuda.capital_pendiente);
  const cuotaActual = Number(deuda.cuota);

  const antes = simularAmortizacion(capitalActual, tasaAnual, cuotaActual, valorResidual);
  const nuevoCapital = Math.max(capitalActual - importe, valorResidual);

  let cuotaNueva = cuotaActual;
  if (tipoReduccion === "reducir_cuota") {
    cuotaNueva = calcularCuota(nuevoCapital, tasaAnual, antes.mesesRestantes, valorResidual);
  }

  const despues = simularAmortizacion(nuevoCapital, tasaAnual, cuotaNueva, valorResidual);
  const nuevaFechaFin = new Date();
  nuevaFechaFin.setMonth(nuevaFechaFin.getMonth() + despues.mesesRestantes);

  await supabase
    .from("deudas")
    .update({
      capital_pendiente: nuevoCapital,
      cuota: cuotaNueva,
      fecha_fin: nuevaFechaFin.toISOString().slice(0, 10),
    })
    .eq("id", deudaId)
    .throwOnError();

  await supabase
    .from("amortizaciones_extra")
    .update({ aplicado: true, aplicado_en: new Date().toISOString() })
    .eq("id", filaId)
    .throwOnError();
}

export async function registrarAmortizacionExtra(formData: FormData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const deuda_id = formData.get("deuda_id") as string;
  const fecha = formData.get("fecha") as string;
  const importe = Number(formData.get("importe") ?? 0);
  const tipo_reduccion = formData.get("tipo_reduccion") as TipoReduccion;
  const recurrencia = (formData.get("recurrencia") as Recurrencia) || "puntual";

  const hoy = new Date().toISOString().slice(0, 10);

  const { data: fila, error } = await supabase
    .from("amortizaciones_extra")
    .insert({
      usuario_id: user.id,
      deuda_id,
      fecha,
      importe,
      tipo_reduccion,
      recurrencia,
      aplicado: false,
    })
    .select("id")
    .single();

  if (!error && fila && fecha <= hoy) {
    await aplicarFilaAmortizacion(supabase, fila.id, deuda_id, importe, tipo_reduccion);
  }

  revalidatePath(`/deudas/${deuda_id}`);
  revalidatePath("/deudas");
  revalidatePath("/home");
}

export async function marcarAmortizacionAplicada(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const deuda_id = formData.get("deuda_id") as string;
  const importe = Number(formData.get("importe"));
  const tipo_reduccion = formData.get("tipo_reduccion") as TipoReduccion;

  await aplicarFilaAmortizacion(supabase, id, deuda_id, importe, tipo_reduccion);

  revalidatePath(`/deudas/${deuda_id}`);
  revalidatePath("/deudas");
  revalidatePath("/home");
}

export async function eliminarAmortizacionExtra(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const deuda_id = formData.get("deuda_id") as string;

  await supabase.from("amortizaciones_extra").delete().eq("id", id).throwOnError();

  revalidatePath(`/deudas/${deuda_id}`);
}

// Glosario: la deuda cuelga de su cuenta de pago; el banco sale de la cuenta.
export async function cambiarCuentaPagoDeuda(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const cuenta_id = (formData.get("cuenta_id") as string) || null;
  if (!id) return;
  // Glosario v2: el error de la base de datos (cuenta cerrada, propiedad distinta) se enseña
  // en la ficha en vez de llevar a la página de error.
  const { error } = await supabase.from("deudas").update({ cuenta_id }).eq("id", id);
  revalidatePath("/deudas");
  revalidatePath(`/deudas/${id}`);
  if (error) {
    redirect(`/deudas/${id}?error=${encodeURIComponent(mensajeParaUsuario(error, "No se ha podido cambiar la cuenta de pago."))}`);
  }
  redirect(`/deudas/${id}`);
}
