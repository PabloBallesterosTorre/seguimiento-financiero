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
import { haceUnAnio, mesesEntre, seRepite, UMBRAL_LITERAL, type Repeticion } from "@/lib/proyeccion";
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

// Qué categorías van por previsto: las de un previsto de gasto activo que sigue vigente en el
// periodo (los de una sola vez, solo en su mes) y las de las deudas.
export function categoriasConPrevisto(
  previstos: {
    tipo: string;
    estado: string;
    categoria_id: string | null;
    subcategoria_id?: string | null;
    fecha_fin: string | null;
    tipo_recurrencia: string;
    fecha: string | null;
  }[],
  categoriasDeuda: (string | null)[],
  inicioPeriodo: string,
  mesActual: string,
  mesDe: (fecha: string) => string
): Set<string> {
  const res = new Set<string>();
  for (const p of previstos) {
    if (p.tipo !== "gasto" || p.estado !== "activo") continue;
    if (p.fecha_fin && p.fecha_fin < inicioPeriodo) continue;
    if (p.tipo_recurrencia === "unica_vez" && (!p.fecha || mesDe(p.fecha) !== mesActual)) continue;
    const clave = p.subcategoria_id ?? p.categoria_id;
    if (clave) res.add(clave);
  }
  for (const c of categoriasDeuda) if (c) res.add(c);
  return res;
}

export type MediaDeGasto = { categoria_id: string; media: number; gastado: number };

// Glosario v2 («siempre se prioriza la media»): para el flujo de caja de Previsión, la media
// mensual de gasto de cada categoría que no va por previsto, con la misma regla que la
// previsión a 30 años (lib/proyeccion): por subcategoría, solo lo que se repite, con más de
// UMBRAL_LITERAL movimientos en el año, en la ventana de la media y con saldos netos. Lleva
// también lo ya gastado en el periodo en curso, para estimar lo que falta en ese mes. Solo
// gastos: los ingresos al cierre con la media siguen por confirmar.
export function mediasDeGasto(args: {
  movimientos: MovimientoParaMedia[];
  categorias: CategoriaParaMedia[];
  hoy: string;
  ventana: { desde: string; hasta: string; meses: number } | null;
  inicioPeriodo: string;
  categoriasPorPrevisto: ReadonlySet<string>;
}): MediaDeGasto[] {
  const { hoy, ventana, inicioPeriodo, categoriasPorPrevisto } = args;
  const cats = new Map(
    args.categorias.map((c) => [c.id, { noSeRepite: Boolean(c.no_se_repite), padreId: c.categoria_padre_id }])
  );
  const porPrevisto = (id: string) => {
    if (categoriasPorPrevisto.has(id)) return true;
    const padre = cats.get(id)?.padreId;
    return Boolean(padre && categoriasPorPrevisto.has(padre));
  };
  const base = new Map<string, MovimientoParaMedia[]>();
  for (const m of args.movimientos) {
    if (m.tipo !== "ingreso" && m.tipo !== "gasto") continue;
    if (m.fecha > hoy) continue;
    const clave = m.subcategoria_id ?? m.categoria_id;
    if (!clave || porPrevisto(clave)) continue;
    if (!seRepite(m.repeticion ?? "categoria", cats.get(clave), cats)) continue;
    if (!base.has(clave)) base.set(clave, []);
    base.get(clave)!.push(m);
  }
  const anio = Number(hoy.slice(0, 4));
  const inicioVentana = haceUnAnio(hoy);
  const res: MediaDeGasto[] = [];
  for (const [categoria_id, movs] of base) {
    const enAnio = (y: number) => movs.filter((m) => Number(m.fecha.slice(0, 4)) === y).length;
    if (Math.max(enAnio(anio), enAnio(anio - 1)) <= UMBRAL_LITERAL) continue;
    const primera = movs.reduce((min, m) => (m.fecha < min ? m.fecha : min), movs[0].fecha);
    const divisor = ventana ? ventana.meses : Math.min(12, Math.max(1, mesesEntre(primera, hoy) + 1));
    const enMedia = ventana
      ? movs.filter((m) => m.fecha >= ventana.desde && m.fecha <= ventana.hasta)
      : movs.filter((m) => m.fecha > inicioVentana);
    const media = -enMedia.reduce((s, m) => s + m.importe, 0) / divisor;
    if (media <= 0.005) continue;
    const neto = movs.filter((m) => m.fecha >= inicioPeriodo).reduce((s, m) => s + m.importe, 0);
    res.push({ categoria_id, media: Math.round(media * 100) / 100, gastado: Math.max(0, -neto) });
  }
  return res;
}
