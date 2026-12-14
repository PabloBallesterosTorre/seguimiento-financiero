import type { createClient } from "@/lib/supabase/server";
import type { Apartado, CambioReparto, CategoriaReparto } from "@/lib/reparto";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type DatosReparto = {
  apartados: (Apartado & { id: string })[];
  cambios: CambioReparto[];
  categorias: CategoriaReparto[];
  cuentasCaprichos: { id: string; nombre: string; banco_nombre: string | null; ambito: "personal" | "conjunto"; activa: boolean; saldo: number }[];
};

// Todo lo que hace falta para el reparto por porcentajes (mejora 5) en una sola lectura.
// Ante un fallo de lectura devuelve listas vacías: la pantalla sigue con el 50/30/20 de
// siempre en vez de romperse.
export async function leerReparto(supabase: SupabaseServerClient): Promise<DatosReparto> {
  const [{ data: apartados }, { data: cambios }, { data: categorias }, { data: cuentas }] = await Promise.all([
    supabase.from("reparto_apartados").select("id, nombre, porcentaje, tipo, orden").order("orden"),
    supabase.from("reparto_cambios").select("vigente_desde, apartados").order("vigente_desde"),
    supabase
      .from("categorias")
      .select("id, nombre, categoria_padre_id, es_categoria_inversion, bloque, apartado_id")
      .order("nombre"),
    supabase
      .from("cuentas")
      .select("id, nombre, banco_nombre, ambito, activa, saldo_actual")
      .eq("es_caprichos", true),
  ]);
  return {
    apartados: (apartados ?? []).map((a) => ({
      id: a.id as string,
      nombre: a.nombre as string,
      porcentaje: Number(a.porcentaje),
      tipo: a.tipo as Apartado["tipo"],
    })),
    cambios: (cambios ?? []).map((c) => ({
      vigente_desde: c.vigente_desde as string,
      apartados: ((c.apartados as (Apartado & { id: string })[]) ?? []).map((a) => ({ ...a, porcentaje: Number(a.porcentaje) })),
    })),
    categorias: (categorias ?? []).map((c) => ({
      id: c.id as string,
      nombre: c.nombre as string,
      categoria_padre_id: (c.categoria_padre_id as string | null) ?? null,
      es_categoria_inversion: Boolean(c.es_categoria_inversion),
      bloque: (c.bloque as CategoriaReparto["bloque"]) ?? null,
      apartado_id: (c.apartado_id as string | null) ?? null,
    })),
    cuentasCaprichos: (cuentas ?? []).map((c) => ({
      id: c.id as string,
      nombre: c.nombre as string,
      banco_nombre: (c.banco_nombre as string | null) ?? null,
      ambito: ((c.ambito as string) === "conjunto" ? "conjunto" : "personal") as "personal" | "conjunto",
      activa: c.activa !== false,
      saldo: Number(c.saldo_actual ?? 0),
    })),
  };
}

// Fondo de una vista: la suma de los saldos de las cuentas de caprichos abiertas de esa vista.
export function fondoDeVista(datos: Pick<DatosReparto, "cuentasCaprichos">, ambito: "personal" | "conjunto"): number {
  return Math.round(
    datos.cuentasCaprichos.filter((c) => c.activa && c.ambito === ambito).reduce((s, c) => s + c.saldo, 0) * 100
  ) / 100;
}
