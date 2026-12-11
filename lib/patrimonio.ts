// Cálculos base del glosario de conceptos financieros (fase 3). Son funciones puras: las
// pantallas (Home, Informes, Planificador) se adaptarán a ellas en la fase final, tal y
// como fija el orden de trabajo del glosario.

export type CuentaSaldo = { saldo_actual: number };
export type InversionValor = { valor_actual: number | null; coste_neto?: number | null };
export type ActivoValor = {
  valor_actual: number | null;
  porcentaje_propiedad: number | null;
  fecha_venta?: string | null;
};
export type DeudaPendiente = { capital_pendiente: number };

export type Patrimonio = {
  liquidez: number;
  inversion: number;
  activos: number;
  deuda: number;
  total: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Valor de un activo para el patrimonio: tu parte del valor actual; 0 si está vendido. */
export function valorActivo(a: ActivoValor): number {
  if (a.fecha_venta) return 0;
  if (a.valor_actual === null || a.valor_actual === undefined) return 0;
  const pct = a.porcentaje_propiedad === null || a.porcentaje_propiedad === undefined ? 100 : Number(a.porcentaje_propiedad);
  return (Number(a.valor_actual) * pct) / 100;
}

/**
 * Patrimonio = liquidez + inversión + activos − deuda (la deuda solo con `conDeuda`).
 * Todas las cuentas cuentan para la liquidez. La inversión vale su valor actual, o su coste
 * si todavía no tiene valoración.
 */
export function calcularPatrimonio(
  datos: {
    cuentas: CuentaSaldo[];
    inversiones: InversionValor[];
    activos: ActivoValor[];
    deudas: DeudaPendiente[];
  },
  conDeuda: boolean
): Patrimonio {
  const liquidez = datos.cuentas.reduce((s, c) => s + Number(c.saldo_actual ?? 0), 0);
  const inversion = datos.inversiones.reduce(
    (s, i) => s + Number(i.valor_actual ?? i.coste_neto ?? 0),
    0
  );
  const activos = datos.activos.reduce((s, a) => s + valorActivo(a), 0);
  const deuda = conDeuda ? datos.deudas.reduce((s, d) => s + Number(d.capital_pendiente ?? 0), 0) : 0;
  return {
    liquidez: r2(liquidez),
    inversion: r2(inversion),
    activos: r2(activos),
    deuda: r2(deuda),
    total: r2(liquidez + inversion + activos - deuda),
  };
}

/** El toggle con/sin deuda: la elección guardada del usuario manda sobre su valor por defecto. */
export function patrimonioConDeuda(config: {
  patrimonio_con_deuda_defecto?: boolean | null;
  patrimonio_con_deuda_elegido?: boolean | null;
} | null): boolean {
  if (config?.patrimonio_con_deuda_elegido !== null && config?.patrimonio_con_deuda_elegido !== undefined) {
    return config.patrimonio_con_deuda_elegido;
  }
  return config?.patrimonio_con_deuda_defecto ?? true;
}

export type MovimientoDisponible = {
  importe: number;
  tipo: string; // ingreso | gasto | traspaso | inversion
};
export type OperacionDisponible = {
  tipo: string; // compra | aportacion | venta | retirada | dividendo | …
  importe: number; // visto desde la inversión: >0 entra dinero en la inversión
  coste_vendido?: number | null;
  resultado?: number | null;
};

export type DineroDisponible = {
  ingresos: number;
  gastos: number;
  aportaciones: number;
  rescates: number;
  resultado: number;
};

/**
 * Dinero disponible de un periodo (glosario):
 *  - Ingresos: movimientos de ingreso + plusvalías realizadas (resultado > 0 de ventas).
 *  - Gastos: movimientos de gasto + pérdidas realizadas (resultado < 0 de ventas).
 *  - Aportaciones: dinero que sale de las cuentas hacia inversión (no es gasto).
 *  - Rescates: coste de lo vendido que vuelve a las cuentas (no es ingreso).
 *  - Resultado = ingresos − gastos − aportaciones + rescates.
 * Los traspasos no cuentan (son dinero entre cuentas propias). Cuentan todas las cuentas.
 * Los importes se devuelven en positivo.
 */
export function calcularDineroDisponible(
  movimientos: MovimientoDisponible[],
  operaciones: OperacionDisponible[]
): DineroDisponible {
  let ingresos = 0;
  let gastos = 0;
  let aportaciones = 0;
  let rescates = 0;

  for (const m of movimientos) {
    const imp = Number(m.importe);
    if (m.tipo === "ingreso") ingresos += imp;
    else if (m.tipo === "gasto") gastos += -imp;
    else if (m.tipo === "inversion") {
      // Las aportaciones salen de la cuenta (importe < 0). Un rescate (importe > 0) se
      // desglosa con su operación: coste vendido como rescate y resultado como plusvalía.
      if (imp < 0) aportaciones += -imp;
    }
  }

  for (const o of operaciones) {
    if (o.tipo !== "venta" && o.tipo !== "retirada") continue;
    const coste = Number(o.coste_vendido ?? 0);
    const res = Number(o.resultado ?? 0);
    rescates += coste;
    if (res > 0) ingresos += res;
    else if (res < 0) gastos += -res;
  }

  return {
    ingresos: r2(ingresos),
    gastos: r2(gastos),
    aportaciones: r2(aportaciones),
    rescates: r2(rescates),
    resultado: r2(ingresos - gastos - aportaciones + rescates),
  };
}
