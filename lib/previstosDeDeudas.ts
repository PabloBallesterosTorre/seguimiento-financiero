import type { MovimientoPrevisto } from "@/lib/prevision";

// Glosario v2 (15-12-2026), limpieza de previstos: la cuota de una deuda ya no se guarda
// como previsto aparte. Sale de la propia deuda (cuota, cuenta, categoría, inicio y fin),
// así que no hay dos sitios que puedan decir cosas distintas. Estas previsiones se
// generan en memoria: no existen en la tabla y no se pueden vincular a mano (las vincula
// sola la conciliación automática, por categoría, cuenta e importe).

export const PREFIJO_PREVISTO_DEUDA = "deuda:";

export const esPrevistoDeDeuda = (id: string) => id.startsWith(PREFIJO_PREVISTO_DEUDA);

export type DeudaParaPrevisto = {
  id: string;
  nombre: string;
  cuota: number | string | null;
  capital_pendiente: number | string | null;
  valor_residual: number | string | null;
  periodicidad: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  cuenta_id: string | null;
  categoria_id: string | null;
};

const PERIODICIDADES = new Set(["mensual", "bimensual", "trimestral", "semestral", "anual"]);

export function previstosDeDeudas(
  deudas: DeudaParaPrevisto[],
  // Los previstos guardados: si una deuda todavía tiene el suyo (activo y con la misma
  // categoría), manda ese y no se genera otro, para no contar la cuota dos veces.
  guardados: Pick<MovimientoPrevisto, "categoria_id" | "estado" | "tipo">[]
): MovimientoPrevisto[] {
  const cubiertas = new Set(
    guardados.filter((p) => p.estado === "activo" && p.tipo === "gasto" && p.categoria_id).map((p) => p.categoria_id)
  );
  return deudas
    .filter((d) => {
      const cuota = Number(d.cuota ?? 0);
      const pendiente = Number(d.capital_pendiente ?? 0) - Number(d.valor_residual ?? 0);
      return cuota > 0 && pendiente > 0.005 && d.fecha_inicio && !(d.categoria_id && cubiertas.has(d.categoria_id));
    })
    .map((d) => ({
      id: `${PREFIJO_PREVISTO_DEUDA}${d.id}`,
      descripcion: `Cuota ${d.nombre}`,
      categoria_id: d.categoria_id,
      cuenta_id: d.cuenta_id,
      tipo: "gasto" as const,
      importe_estimado: Number(d.cuota),
      importe_min: null,
      importe_max: null,
      tipo_recurrencia: "recurrente" as const,
      periodicidad: (PERIODICIDADES.has(d.periodicidad ?? "") ? d.periodicidad : "mensual") as MovimientoPrevisto["periodicidad"],
      fecha: null,
      fecha_inicio: d.fecha_inicio,
      fecha_fin: d.fecha_fin,
      estado: "activo" as const,
      origen_calculo: "fijo" as const,
      es_presupuesto: false,
    }));
}

export const SELECT_DEUDA_PREVISTO =
  "id, nombre, cuota, capital_pendiente, valor_residual, periodicidad, fecha_inicio, fecha_fin, cuenta_id, categoria_id";
