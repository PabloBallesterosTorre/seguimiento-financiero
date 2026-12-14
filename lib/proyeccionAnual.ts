import type { Ambito, DatosProyeccion, MesProyectado, Vista } from "@/lib/proyeccion";

// Glosario v2, mejora 6: la pantalla de Previsión a 30 años. Por años desplegables a meses,
// en tres vistas y con o sin deuda. Aquí solo se agrupa lo que ya calcula lib/proyeccion.

export type FilaProyeccion = {
  etiqueta: string; // "2027" o "2027-03"
  liquidez: number;
  inversion: number;
  activos: number;
  deuda: number;
  patrimonioConDeuda: number;
  patrimonioSinDeuda: number;
  // Ingresos menos gastos del periodo (en un año, la suma de sus meses). Las aportaciones a
  // inversión no restan: el dinero sigue siendo tuyo.
  flujoNeto: number;
};

export type AnioProyeccion = FilaProyeccion & { meses: FilaProyeccion[] };

const fila = (etiqueta: string, m: MesProyectado, vista: Vista): FilaProyeccion => {
  const c = m.vistas[vista];
  return {
    etiqueta,
    liquidez: c.liquidez,
    inversion: c.inversion,
    activos: c.activos,
    deuda: c.deuda,
    patrimonioConDeuda: c.patrimonioConDeuda,
    patrimonioSinDeuda: c.patrimonioSinDeuda,
    flujoNeto: c.ingresos - c.gastos,
  };
};

// Cada año muestra las cifras al cierre de su último mes proyectado (son saldos, no flujos).
export function agruparPorAnios(meses: MesProyectado[], vista: Vista): AnioProyeccion[] {
  const porAnio = new Map<string, MesProyectado[]>();
  for (const m of meses) {
    const anio = m.mes.slice(0, 4);
    const lista = porAnio.get(anio);
    if (lista) lista.push(m);
    else porAnio.set(anio, [m]);
  }
  return Array.from(porAnio.entries()).map(([anio, lista]) => {
    const meses = lista.map((m) => fila(m.mes, m, vista));
    return {
      ...fila(anio, lista[lista.length - 1], vista),
      flujoNeto: meses.reduce((s, m) => s + m.flujoNeto, 0),
      meses,
    };
  });
}

export type CifrasHoy = Omit<FilaProyeccion, "etiqueta" | "flujoNeto">;

// La foto de hoy, con los mismos datos de partida que la previsión y en sus tres vistas.
// Una inversión sin propiedad cuenta como la de su cuenta, o como personal (igual que en
// lib/proyeccion).
export function cifrasDeHoy(datos: DatosProyeccion): Record<Vista, CifrasHoy> {
  const vacia = (): CifrasHoy => ({ liquidez: 0, inversion: 0, activos: 0, deuda: 0, patrimonioConDeuda: 0, patrimonioSinDeuda: 0 });
  const r: Record<Vista, CifrasHoy> = { personal: vacia(), conjunto: vacia(), total: vacia() };
  const ambitoCuenta = new Map(datos.cuentas.map((c) => [c.id, c.ambito]));
  const sumar = (a: Ambito, k: "liquidez" | "inversion" | "activos" | "deuda", v: number) => {
    r[a][k] += v;
    r.total[k] += v;
  };
  for (const c of datos.cuentas) sumar(c.ambito, "liquidez", c.saldo);
  for (const i of datos.inversiones) {
    const a = i.ambito ?? (i.cuentaId ? ambitoCuenta.get(i.cuentaId) : undefined) ?? "personal";
    sumar(a, "inversion", i.valor);
  }
  for (const a of datos.activos) sumar(a.ambito, "activos", a.valor);
  for (const d of datos.deudas) sumar(d.ambito, "deuda", d.capitalPendiente);
  for (const v of Object.values(r)) {
    v.patrimonioSinDeuda = v.liquidez + v.inversion + v.activos;
    v.patrimonioConDeuda = v.patrimonioSinDeuda - v.deuda;
  }
  return r;
}
