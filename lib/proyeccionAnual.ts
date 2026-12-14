import type { MesProyectado, Vista } from "@/lib/proyeccion";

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
  return Array.from(porAnio.entries()).map(([anio, lista]) => ({
    ...fila(anio, lista[lista.length - 1], vista),
    meses: lista.map((m) => fila(m.mes, m, vista)),
  }));
}
