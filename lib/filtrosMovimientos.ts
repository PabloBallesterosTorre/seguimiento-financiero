// Filtros de la pantalla de Movimientos (glosario v2, mejora 6): cuenta, categoría (con sus
// subcategorías), rango de fechas y tipo. Llegan por la URL, así que se validan antes de
// meterlos en la consulta.

export type FiltrosMovimientos = {
  cuenta: string | null;
  categoria: string | null;
  desde: string | null;
  hasta: string | null;
  tipo: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const TIPOS_MOVIMIENTO = ["ingreso", "gasto", "traspaso", "inversion"] as const;

export function leerFiltrosMovimientos(p: Record<string, string | undefined>): FiltrosMovimientos {
  const valido = (v: string | undefined, re: RegExp) => (v && re.test(v) ? v : null);
  return {
    cuenta: valido(p.cuenta, UUID),
    categoria: valido(p.categoria, UUID),
    desde: valido(p.desde, FECHA),
    hasta: valido(p.hasta, FECHA),
    tipo: p.tipo && (TIPOS_MOVIMIENTO as readonly string[]).includes(p.tipo) ? p.tipo : null,
  };
}

type Filtrable = {
  eq(columna: string, valor: string): Filtrable;
  gte(columna: string, valor: string): Filtrable;
  lte(columna: string, valor: string): Filtrable;
  or(filtro: string): Filtrable;
};

// `idsCategoria`: la categoría elegida y sus subcategorías (ya validadas: son ids de la base
// de datos o el uuid comprobado arriba).
export function aplicarFiltrosMovimientos<T>(consulta: T, f: FiltrosMovimientos, idsCategoria: string[] | null): T {
  let q = consulta as unknown as Filtrable;
  if (f.cuenta) q = q.eq("cuenta_id", f.cuenta);
  if (idsCategoria && idsCategoria.length > 0) {
    const lista = idsCategoria.join(",");
    q = q.or(`categoria_id.in.(${lista}),subcategoria_id.in.(${lista})`);
  }
  if (f.desde) q = q.gte("fecha", f.desde);
  if (f.hasta) q = q.lte("fecha", f.hasta);
  if (f.tipo) q = q.eq("tipo", f.tipo);
  return q as unknown as T;
}
