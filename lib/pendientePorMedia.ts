// Glosario v2 (15-12-2026), «Consecuencia para "Cómo va el mes"», con la decisión de Pablo del
// mismo día: «Puedes gastar» solo descuenta los gastos FIJOS que quedan por pagar. Lo variable
// (hogar, compras, salud, regalos...) no se descuenta: si un mes va justo, se aplaza.
//
// Una categoría es fija si, en todos los meses completos de la ventana de la media (al menos
// dos), tiene gasto neto y ninguno se separa más de un 15 % de su media (regla aceptada por
// Pablo). Lo pendiente es esa media menos lo ya gastado en el periodo, sin bajar de 0.
//
// Una categoría va por media o por previsto, nunca por los dos: si tiene un previsto activo o
// es la de una deuda, manda el previsto. Tampoco entra lo marcado como «no se repite».
import { seRepite, type Repeticion } from "@/lib/proyeccion";
import type { ApunteReparto } from "@/lib/regla503020";

export const TOLERANCIA_GASTO_FIJO = 0.15;
export const MESES_MINIMOS_GASTO_FIJO = 2;

export type MovimientoParaMedia = {
  fecha: string;
  importe: number;
  tipo: string;
  categoria_id: string | null;
  subcategoria_id?: string | null;
  repeticion?: Repeticion | null;
};

export type CategoriaParaMedia = { id: string; categoria_padre_id: string | null; no_se_repite?: boolean | null };

export type PendientePorMedia = ApunteReparto & { categoria_id: string; media: number; gastado: number };

// Etiquetas "YYYY-MM" de `desde` a `hasta`, las dos incluidas.
export function etiquetasDeMeses(desde: string, hasta: string): string[] {
  const res: string[] = [];
  let y = Number(desde.slice(0, 4));
  let m = Number(desde.slice(5, 7));
  for (let k = `${desde.slice(0, 7)}`; k <= hasta; ) {
    res.push(k);
    m === 12 ? ((y += 1), (m = 1)) : (m += 1);
    k = `${y}-${String(m).padStart(2, "0")}`;
  }
  return res;
}

export function pendientesPorMedia(args: {
  movimientos: MovimientoParaMedia[];
  categorias: CategoriaParaMedia[];
  hoy: string;
  // Meses completos de la ventana de la media ("YYYY-MM", de nómina a nómina).
  meses: string[];
  // Mes (de nómina a nómina) al que pertenece una fecha.
  mesDe: (fecha: string) => string;
  // Inicio del periodo en curso.
  inicioPeriodo: string;
  // Categorías que van por previsto (o por deuda): no se estiman con la media.
  categoriasPorPrevisto: ReadonlySet<string>;
}): PendientePorMedia[] {
  const { hoy, meses, mesDe, inicioPeriodo, categoriasPorPrevisto } = args;
  if (meses.length < MESES_MINIMOS_GASTO_FIJO) return [];
  const enVentana = new Set(meses);
  const cats = new Map(
    args.categorias.map((c) => [c.id, { noSeRepite: Boolean(c.no_se_repite), padreId: c.categoria_padre_id }])
  );
  const porPrevisto = (id: string) => {
    if (categoriasPorPrevisto.has(id)) return true;
    const padre = cats.get(id)?.padreId;
    return Boolean(padre && categoriasPorPrevisto.has(padre));
  };

  // Por categoría: neto de cada mes de la ventana y neto del periodo en curso.
  const porMes = new Map<string, Map<string, number>>();
  const enPeriodo = new Map<string, number>();
  for (const m of args.movimientos) {
    if (m.tipo !== "ingreso" && m.tipo !== "gasto") continue;
    if (m.fecha > hoy) continue;
    const clave = m.subcategoria_id ?? m.categoria_id;
    if (!clave || porPrevisto(clave)) continue;
    if (!seRepite(m.repeticion ?? "categoria", cats.get(clave), cats)) continue;
    if (m.fecha >= inicioPeriodo) enPeriodo.set(clave, (enPeriodo.get(clave) ?? 0) + m.importe);
    const mes = mesDe(m.fecha);
    if (!enVentana.has(mes)) continue;
    if (!porMes.has(clave)) porMes.set(clave, new Map());
    const netos = porMes.get(clave)!;
    netos.set(mes, (netos.get(mes) ?? 0) + m.importe);
  }

  const resultado: PendientePorMedia[] = [];
  for (const [categoria_id, netos] of porMes) {
    const gastos = meses.map((mes) => -(netos.get(mes) ?? 0));
    if (gastos.some((g) => g <= 0)) continue; // algún mes sin gasto: no es fijo
    const media = gastos.reduce((s, g) => s + g, 0) / gastos.length;
    if (gastos.some((g) => Math.abs(g - media) > media * TOLERANCIA_GASTO_FIJO + 0.005)) continue;

    const gastado = Math.max(0, -(enPeriodo.get(categoria_id) ?? 0));
    const pendiente = Math.round(Math.max(0, media - gastado) * 100) / 100;
    if (pendiente <= 0) continue;
    resultado.push({ categoria_id, importe: -pendiente, media: Math.round(media * 100) / 100, gastado });
  }
  return resultado;
}
