import type { createClient } from "@/lib/supabase/server";
import { leerTodas } from "@/lib/supabase/leerTodas";
import type { MovimientoPrevisto, RangoDeMes } from "@/lib/prevision";
import { conciliacionesAutomaticas } from "@/lib/conciliacionAutomatica";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type ConciliacionConOrigen = {
  previsto_id: string;
  periodo: string;
  movimiento_real_id: string | null;
  // true: calculada al leer (lib/conciliacionAutomatica.ts), no guardada.
  automatica: boolean;
};

// Las conciliaciones de los previstos: las manuales guardadas más las automáticas, que se
// calculan con los movimientos de los últimos 13 meses. Todas las pantallas que cuentan lo
// pendiente de un previsto (Home, Informes, Planificador, Previsión y el calendario) usan
// esta misma lista, para que ninguna cuente dos veces lo que otra ya da por cumplido.
export async function leerConciliaciones(
  supabase: Cliente,
  previstos: MovimientoPrevisto[],
  mesDe: (fecha: string) => string = (f) => f.slice(0, 7),
  rangoDe?: RangoDeMes
): Promise<ConciliacionConOrigen[]> {
  const desde = new Date();
  desde.setMonth(desde.getMonth() - 13, 1);
  const [{ data: manuales }, { data: movimientos }, { data: categorias }] = await Promise.all([
    supabase.from("previsto_conciliaciones").select("previsto_id, periodo, movimiento_real_id"),
    leerTodas(() =>
      supabase
        .from("movimientos")
        .select("id, fecha, importe, tipo, cuenta_id, categoria_id, subcategoria_id")
        .gte("fecha", desde.toISOString().slice(0, 10))
    ),
    supabase.from("categorias").select("id, categoria_padre_id, es_categoria_inversion"),
  ]);

  const padre = new Map((categorias ?? []).map((c) => [c.id as string, (c.categoria_padre_id as string | null) ?? null]));
  const inversion = new Set((categorias ?? []).filter((c) => c.es_categoria_inversion).map((c) => c.id as string));
  const lista: ConciliacionConOrigen[] = (manuales ?? []).map((c) => ({
    previsto_id: c.previsto_id as string,
    periodo: c.periodo as string,
    movimiento_real_id: (c.movimiento_real_id as string | null) ?? null,
    automatica: false,
  }));

  const automaticas = conciliacionesAutomaticas(
    previstos,
    (movimientos ?? []).map((m) => ({
      id: m.id as string,
      fecha: m.fecha as string,
      importe: Number(m.importe),
      tipo: m.tipo as string,
      cuenta_id: m.cuenta_id as string,
      categoria_id: ((m.subcategoria_id ?? m.categoria_id) as string | null) ?? null,
    })),
    lista,
    {
      mesDe,
      rangoDe,
      categoriaEfectiva: (id) => padre.get(id) ?? id,
      esCategoriaInversion: (id) => (id ? inversion.has(id) || inversion.has(padre.get(id) ?? "") : false),
    }
  );
  return [...lista, ...automaticas.map((a) => ({ ...a, automatica: true }))];
}
