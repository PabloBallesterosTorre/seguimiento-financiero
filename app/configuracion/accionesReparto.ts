"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mensajeParaUsuario } from "@/lib/errores";
import { validarApartados, type Apartado } from "@/lib/reparto";

export type ResultadoReparto = { ok: true } | { ok: false; error: string };

// Guarda el reparto entero (glosario v2, mejora 5). La base de datos lo comprueba otra vez y
// deja la foto en el historial: el reparto cuenta desde este momento.
export async function guardarReparto(apartados: Apartado[]): Promise<ResultadoReparto> {
  const limpios = apartados.map((a) => ({
    id: a.id || undefined,
    nombre: a.nombre.trim(),
    porcentaje: Math.round(Number(a.porcentaje) * 100) / 100,
    tipo: a.tipo,
  }));
  const error = validarApartados(limpios);
  if (error) return { ok: false, error };

  const supabase = await createClient();
  const { error: errorGuardar } = await supabase.rpc("guardar_reparto", { p_apartados: limpios });
  if (errorGuardar) return { ok: false, error: mensajeParaUsuario(errorGuardar, "No se ha podido guardar el reparto.") };

  revalidatePath("/configuracion");
  revalidatePath("/home");
  revalidatePath("/informes");
  revalidatePath("/metas");
  return { ok: true };
}

// Guarda el apartado de cada categoría tal como lo deja el usuario tras revisar la propuesta.
export async function guardarAsignacionApartados(
  asignaciones: { categoriaId: string; apartadoId: string | null }[]
): Promise<ResultadoReparto> {
  const supabase = await createClient();
  for (const a of asignaciones) {
    const { error } = await supabase.from("categorias").update({ apartado_id: a.apartadoId }).eq("id", a.categoriaId);
    if (error) return { ok: false, error: mensajeParaUsuario(error, "No se ha podido guardar la asignación.") };
  }
  revalidatePath("/configuracion");
  revalidatePath("/categorias");
  revalidatePath("/home");
  revalidatePath("/informes");
  return { ok: true };
}
