// Glosario v2 (15-12-2026), «Consecuencia para "Cómo va el mes"», confirmado por Pablo: lo
// que falta por gastar de una categoría que va por media se estima con su media mensual menos
// lo ya gastado en el periodo, sin bajar de 0. Una categoría va por media o por previsto,
// nunca por los dos: si tiene un previsto activo (o es la de una deuda), manda el previsto.
//
// La media es la misma que la de la previsión a 30 años (lib/proyeccion): por subcategoría,
// solo lo que se repite, con más de UMBRAL_LITERAL movimientos en el año, en la ventana de la
// media y con saldos netos. Solo se estiman gastos: los ingresos al cierre siguen aparte.
import { haceUnAnio, mesesEntre, seRepite, UMBRAL_LITERAL, type Repeticion } from "@/lib/proyeccion";
import type { ApunteReparto } from "@/lib/regla503020";
import type { VentanaMedia } from "@/lib/ventanaMedia";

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

export function pendientesPorMedia(args: {
  movimientos: MovimientoParaMedia[];
  categorias: CategoriaParaMedia[];
  hoy: string;
  ventana: VentanaMedia | null;
  // Inicio del periodo en curso (de nómina a nómina).
  inicioPeriodo: string;
  // Categorías que van por previsto (o por deuda): no se estiman con la media.
  categoriasPorPrevisto: ReadonlySet<string>;
}): PendientePorMedia[] {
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
  const resultado: PendientePorMedia[] = [];
  for (const [categoria_id, movs] of base) {
    const enAnio = (y: number) => movs.filter((m) => Number(m.fecha.slice(0, 4)) === y).length;
    if (Math.max(enAnio(anio), enAnio(anio - 1)) <= UMBRAL_LITERAL) continue;

    const primera = movs.reduce((min, m) => (m.fecha < min ? m.fecha : min), movs[0].fecha);
    const divisor = ventana ? ventana.meses : Math.min(12, Math.max(1, mesesEntre(primera, hoy) + 1));
    const enMedia = ventana
      ? movs.filter((m) => m.fecha >= ventana.desde && m.fecha <= ventana.hasta)
      : movs.filter((m) => m.fecha > inicioVentana);
    const media = enMedia.reduce((s, m) => s + m.importe, 0) / divisor;
    if (media >= 0) continue; // va por ingreso neto: no es gasto que quede por pagar

    const neto = movs.filter((m) => m.fecha >= inicioPeriodo).reduce((s, m) => s + m.importe, 0);
    const gastado = Math.max(0, -neto);
    const pendiente = Math.round(Math.max(0, -media - gastado) * 100) / 100;
    if (pendiente <= 0) continue;
    resultado.push({ categoria_id, importe: -pendiente, media: Math.round(-media * 100) / 100, gastado });
  }
  return resultado;
}
