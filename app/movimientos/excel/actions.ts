"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { compararExcel, type ResultadoComparacion } from "@/lib/edicionExcel";
import { leerCategoriasExcel, leerMovimientosPorId } from "@/lib/edicionExcelServidor";

const MAXIMO_FILAS = 20000;

async function comparar(filas: string[][]): Promise<ResultadoComparacion> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { cambios: [], rechazados: [], ignorados: [], sinCambios: 0, error: "Sesión caducada." };
  if (!Array.isArray(filas) || filas.length > MAXIMO_FILAS) {
    return { cambios: [], rechazados: [], ignorados: [], sinCambios: 0, error: "El archivo tiene demasiadas filas." };
  }
  const limpias = filas.map((f) => (Array.isArray(f) ? f.map((v) => String(v ?? "")) : []));
  const cabecera = (limpias[0] ?? []).map((c) => c.trim().toLowerCase());
  const iId = cabecera.indexOf("id");
  const ids = iId >= 0 ? limpias.slice(1).map((f) => (f[iId] ?? "").trim()).filter(Boolean) : [];
  const [movimientos, categorias] = await Promise.all([leerMovimientosPorId(supabase, ids), leerCategoriasExcel(supabase)]);
  return compararExcel(limpias, movimientos, categorias);
}

// Resumen previo: no cambia nada.
export async function previsualizarExcel(filas: string[][]): Promise<ResultadoComparacion> {
  return comparar(filas);
}

export type ResultadoAplicar =
  | { ok: true; aplicados: number; rechazados: ResultadoComparacion["rechazados"]; ignorados: ResultadoComparacion["ignorados"] }
  | { ok: false; error: string };

// Vuelve a comparar en el servidor (no se fía de lo que manda el navegador) y aplica todo en
// una transacción, guardando el estado anterior de cada movimiento.
export async function aplicarExcel(filas: string[][]): Promise<ResultadoAplicar> {
  const r = await comparar(filas);
  if (r.error) return { ok: false, error: r.error };
  if (r.cambios.length === 0) return { ok: true, aplicados: 0, rechazados: r.rechazados, ignorados: r.ignorados };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("aplicar_ediciones_excel", {
    p_cambios: r.cambios.map((c) => ({ id: c.id, antes: c.antes, despues: c.despues })),
  });
  if (error) {
    console.error("aplicarExcel", error);
    return { ok: false, error: error.code === "P0001" ? error.message : "No se han podido aplicar los cambios. No se ha cambiado nada." };
  }
  revalidatePath("/movimientos");
  revalidatePath("/home");
  revalidatePath("/informes");
  return { ok: true, aplicados: Number(data ?? 0), rechazados: r.rechazados, ignorados: r.ignorados };
}
