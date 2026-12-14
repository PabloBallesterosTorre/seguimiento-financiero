"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Bloque } from "@/lib/regla503020";
import { mensajeParaUsuario } from "@/lib/errores";
import { proponerApartado, type Apartado, type CategoriaReparto } from "@/lib/reparto";

export type ResultadoCategoria = { ok: true } | { ok: false; error: string };

const BLOQUES_VALIDOS: Bloque[] = ["ingreso", "necesario", "capricho"];

function leerCamposCategoria(formData: FormData) {
  const bloque = formData.get("bloque") as string;
  // Glosario v2, mejora 4: para la previsión. "No se repite" excluye la categoría entera de
  // lo que se proyecta; el importe fijado (el bonus) sustituye a su histórico, en un mes y
  // una cuenta concretos.
  const conImporteFijo = formData.get("con_importe_fijo") === "on";
  const importe = Number(formData.get("importe_fijo") ?? 0);
  const mes = Number(formData.get("mes_importe_fijo") ?? 0);
  const tipo = formData.get("tipo_importe_fijo") === "gasto" ? "gasto" : "ingreso";
  const cuenta = ((formData.get("cuenta_importe_fijo_id") as string) || "").trim() || null;
  return {
    nombre: formData.get("nombre") as string,
    categoria_padre_id: (formData.get("categoria_padre_id") as string) || null,
    es_categoria_inversion: formData.get("es_categoria_inversion") === "on",
    bloque: BLOQUES_VALIDOS.includes(bloque as Bloque) ? (bloque as Bloque) : null,
    no_se_repite: formData.get("no_se_repite") === "on",
    importe_fijo: conImporteFijo ? importe : null,
    tipo_importe_fijo: conImporteFijo ? tipo : null,
    mes_importe_fijo: conImporteFijo ? mes : null,
    cuenta_importe_fijo_id: conImporteFijo ? cuenta : null,
  };
}

function validarCampos(c: ReturnType<typeof leerCamposCategoria>): string | null {
  if (c.importe_fijo === null) return null;
  if (!Number.isFinite(c.importe_fijo) || c.importe_fijo <= 0) return "El importe fijado tiene que ser mayor que cero.";
  if (!c.mes_importe_fijo || c.mes_importe_fijo < 1 || c.mes_importe_fijo > 12) return "Elige el mes del importe fijado.";
  if (!c.cuenta_importe_fijo_id) return "Elige la cuenta del importe fijado (por ejemplo, la de la nómina).";
  return null;
}

async function cuentaCerrada(supabase: Awaited<ReturnType<typeof createClient>>, id: string | null): Promise<boolean> {
  if (!id) return false;
  const { data } = await supabase.from("cuentas").select("activa").eq("id", id).maybeSingle();
  return data?.activa === false;
}

// Glosario v2, mejora 5: con un reparto configurado, una categoría nueva nace ya con el
// apartado que propone el criterio (editable en Configuración → Reparto). Una subcategoría
// sin bloque propio no lo lleva: hereda el de su madre.
async function apartadoPropuesto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  campos: ReturnType<typeof leerCamposCategoria>
): Promise<string | null> {
  const { data: apartados } = await supabase.from("reparto_apartados").select("id, nombre, porcentaje, tipo");
  if (!apartados?.length) return null;
  if (campos.categoria_padre_id && !campos.bloque && !campos.es_categoria_inversion) return null;
  const padre = campos.categoria_padre_id
    ? (
        await supabase
          .from("categorias")
          .select("id, categoria_padre_id, es_categoria_inversion, bloque, apartado_id")
          .eq("id", campos.categoria_padre_id)
          .maybeSingle()
      ).data
    : null;
  const nueva: CategoriaReparto = {
    id: "",
    categoria_padre_id: campos.categoria_padre_id,
    es_categoria_inversion: campos.es_categoria_inversion,
    bloque: campos.bloque,
    apartado_id: null,
  };
  return proponerApartado(
    nueva,
    (padre as CategoriaReparto | null) ?? undefined,
    apartados.map((a) => ({ ...a, porcentaje: Number(a.porcentaje) })) as (Apartado & { id: string })[]
  );
}

export async function crearCategoria(formData: FormData): Promise<ResultadoCategoria> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Sesión caducada." };

  const campos = leerCamposCategoria(formData);
  const invalido = validarCampos(campos);
  if (invalido) return { ok: false, error: invalido };
  if (await cuentaCerrada(supabase, campos.cuenta_importe_fijo_id)) {
    return { ok: false, error: "La cuenta del importe fijado está cerrada." };
  }

  const apartado_id = await apartadoPropuesto(supabase, campos);
  const { error } = await supabase.from("categorias").insert({ usuario_id: user.id, ...campos, apartado_id });
  if (error) return { ok: false, error: mensajeParaUsuario(error, "No se ha podido crear la categoría.") };

  revalidatePath("/categorias");
  return { ok: true };
}

export async function actualizarCategoria(formData: FormData): Promise<ResultadoCategoria> {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  const campos = leerCamposCategoria(formData);
  const invalido = validarCampos(campos);
  if (invalido) return { ok: false, error: invalido };
  if (await cuentaCerrada(supabase, campos.cuenta_importe_fijo_id)) {
    return { ok: false, error: "La cuenta del importe fijado está cerrada." };
  }

  const { error } = await supabase.from("categorias").update(campos).eq("id", id);
  if (error) return { ok: false, error: mensajeParaUsuario(error, "No se ha podido guardar la categoría.") };

  revalidatePath("/categorias");
  revalidatePath("/prevision");
  return { ok: true };
}

export async function eliminarCategoria(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  await supabase.from("categorias").delete().eq("id", id).throwOnError();

  revalidatePath("/categorias");
}

// Plantilla inicial ofrecida a un usuario nuevo sin categorías todavía, para no obligarle
// a crearlas todas a mano una a una antes de poder categorizar su primer movimiento
// importado. Son solo un punto de partida editable/eliminable, no una lista cerrada. Cada
// una trae ya su bloque de la regla 50/30/20 para que el gráfico funcione desde el primer
// mes; las transferencias entre cuentas propias no llevan, porque se anulan entre sí.
const CATEGORIAS_SUGERIDAS: { nombre: string; bloque: Bloque | null }[] = [
  { nombre: "Nómina", bloque: "ingreso" },
  { nombre: "Alimentación", bloque: "necesario" },
  { nombre: "Vivienda", bloque: "necesario" },
  { nombre: "Transporte", bloque: "necesario" },
  { nombre: "Ocio", bloque: "capricho" },
  { nombre: "Salud", bloque: "necesario" },
  { nombre: "Compras", bloque: "capricho" },
  { nombre: "Ahorro e Inversión", bloque: null },
  { nombre: "Transferencias entre cuentas propias", bloque: null },
];

export async function crearCategoriasSugeridas() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase
    .from("categorias")
    .insert(
      CATEGORIAS_SUGERIDAS.map(({ nombre, bloque }) => ({
        usuario_id: user.id,
        nombre,
        categoria_padre_id: null,
        es_categoria_inversion: nombre === "Ahorro e Inversión",
        bloque,
      }))
    )
    .throwOnError();

  revalidatePath("/categorias");
}

export type MovimientoAsociado = {
  id: string;
  fecha: string;
  descripcion: string;
  importe: number;
  tipo: string;
  cuentas: { nombre: string; banco_nombre: string } | null;
};

// Movimientos asociados a una categoría, para la vista de detalle al editar:
// el llamador decide qué ids incluir (solo la propia si es una subcategoría,
// o ella más sus subcategorías si es una categoría padre).
export async function obtenerMovimientosDeCategoria(categoriaIds: string[]): Promise<MovimientoAsociado[]> {
  const supabase = await createClient();

  if (categoriaIds.length === 0) return [];

  const { data } = await supabase
    .from("movimientos")
    .select("id, fecha, descripcion, importe, tipo, cuentas!cuenta_id(nombre, banco_nombre)")
    .in("categoria_id", categoriaIds)
    .order("fecha", { ascending: false })
    .limit(200);

  return (data ?? []) as unknown as MovimientoAsociado[];
}
