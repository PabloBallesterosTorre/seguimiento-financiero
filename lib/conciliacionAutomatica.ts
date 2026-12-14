// Conciliación automática de previstos (14-12-2026, pedida por Pablo).
//
// Un previsto (la nómina, el alquiler, las aportaciones a Vanguard…) deja de contar como
// pendiente cuando se concilia con su movimiento real. Hasta ahora eso solo se hacía a mano
// en Previsión, y lo que no se conciliaba se contaba dos veces: una en lo real y otra como
// pendiente (la paga extra y el alquiler de diciembre inflaban la base de ingresos en unos
// 4.170 €, y las aportaciones a inversión salían a 750 € en vez de unos 500 €).
//
// Esto NO guarda nada: se calcula al leer, y se suma a las conciliaciones manuales. Así
// cubre también los movimientos que se categorizan después de importarlos, y no cambia los
// datos de nadie. Una conciliación manual siempre va primero: lo automático solo rellena
// las ocurrencias del mes que siguen sin conciliar.
//
// Cuándo un movimiento real cumple una ocurrencia de un previsto:
//   - Mismo periodo (el mes financiero, el mismo que usa el resto de la previsión).
//   - Misma cuenta, si el previsto tiene cuenta.
//   - El mismo criterio que ya se usaba para proponer la vinculación al importar
//     (previstosCoincidentes): mismo tipo, la misma categoría o una hija suya, e importe
//     parecido (±30 %, mínimo 20 €, o dentro de su horquilla si la tiene).
//   - O, para un previsto de una categoría de inversión: un movimiento de inversión sin
//     categoría (la ejecución del bróker) en la misma cuenta y por el mismo importe.
//   - Cada movimiento cumple como mucho un previsto, y cada previsto como mucho tantas
//     ocurrencias como tiene en el mes. Los presupuestos de categoría no se concilian (ya
//     se apagan solos con el gasto real).
import {
  contarConciliacionesPorMes,
  ocurrenciasEnMes,
  previstosCoincidentes,
  type MovimientoPrevisto,
} from "@/lib/prevision";

export type MovimientoConciliable = {
  id: string;
  fecha: string;
  importe: number;
  tipo: string;
  cuenta_id: string;
  categoria_id: string | null;
};

export type ConciliacionLeida = { previsto_id: string; periodo: string; movimiento_real_id?: string | null };

export type ConciliacionAutomatica = {
  previsto_id: string;
  periodo: string;
  movimiento_real_id: string;
  automatica: true;
};

export function conciliacionesAutomaticas(
  previstos: MovimientoPrevisto[],
  movimientos: MovimientoConciliable[],
  manuales: ConciliacionLeida[],
  opciones: {
    mesDe?: (fecha: string) => string;
    categoriaEfectiva?: (id: string) => string;
    esCategoriaInversion?: (id: string | null) => boolean;
  } = {}
): ConciliacionAutomatica[] {
  const mesDe = opciones.mesDe ?? ((f: string) => f.slice(0, 7));
  const categoriaEfectiva = opciones.categoriaEfectiva ?? ((id: string) => id);
  const esCategoriaInversion = opciones.esCategoriaInversion ?? (() => false);

  const conciliables = previstos.filter(
    (p) => p.estado !== "pausado" && !p.es_presupuesto && p.tipo !== "traspaso" && Number(p.importe_estimado) > 0
  );
  if (conciliables.length === 0) return [];

  const usados = new Set(manuales.map((c) => c.movimiento_real_id).filter(Boolean) as string[]);
  const ocupadas = contarConciliacionesPorMes(manuales, mesDe);
  const resultado: ConciliacionAutomatica[] = [];

  const libres = (p: MovimientoPrevisto, mes: string) => {
    const year = Number(mes.slice(0, 4));
    const month = Number(mes.slice(5, 7));
    return ocurrenciasEnMes(p, year, month) - (ocupadas.get(`${p.id}:${mes}`) ?? 0);
  };
  const asignar = (p: MovimientoPrevisto, m: MovimientoConciliable, mes: string) => {
    usados.add(m.id);
    ocupadas.set(`${p.id}:${mes}`, (ocupadas.get(`${p.id}:${mes}`) ?? 0) + 1);
    resultado.push({ previsto_id: p.id, periodo: m.fecha, movimiento_real_id: m.id, automatica: true });
  };

  // Por fecha: si sobran movimientos, cumplen las ocurrencias los primeros del mes.
  const ordenados = [...movimientos].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));

  for (const m of ordenados) {
    if (usados.has(m.id)) continue;
    const importe = Number(m.importe);
    if (importe === 0) continue;
    const mes = mesDe(m.fecha);
    const mismaCuenta = (p: MovimientoPrevisto) => !p.cuenta_id || p.cuenta_id === m.cuenta_id;

    let candidatos: MovimientoPrevisto[] = [];
    if ((m.tipo === "ingreso" || m.tipo === "gasto") && m.categoria_id) {
      const tipo = m.tipo;
      // El signo manda sobre el tipo guardado: un reembolso apuntado como gasto no cumple
      // un previsto de gasto.
      if ((tipo === "ingreso") !== importe > 0) continue;
      candidatos = previstosCoincidentes(
        { fecha: m.fecha, tipo, categoria_id: m.categoria_id, importe },
        conciliables,
        mesDe,
        categoriaEfectiva
      );
    } else if (m.tipo === "inversion" && !m.categoria_id && importe < 0) {
      candidatos = conciliables.filter(
        (p) =>
          p.tipo === "gasto" &&
          esCategoriaInversion(p.categoria_id) &&
          Math.abs(Math.abs(importe) - Number(p.importe_estimado)) < 0.005
      );
    }

    // Entre los que encajan igual, el que tiene más ocurrencias libres ese mes: así dos
    // aportaciones semanales del mismo importe (Vanguard U.S. 500 y FTSE, 50 € cada una) se
    // reparten las ejecuciones en vez de quedarse una con todas.
    const validos = candidatos.filter((p) => mismaCuenta(p) && libres(p, mes) > 0);
    const exactos = validos.filter((p) => p.categoria_id === m.categoria_id);
    const grupo = exactos.length > 0 ? exactos : validos;
    const elegido = grupo.reduce<MovimientoPrevisto | undefined>(
      (mejor, p) => (!mejor || libres(p, mes) > libres(mejor, mes) ? p : mejor),
      undefined
    );
    if (elegido) asignar(elegido, m, mes);
  }
  return resultado;
}
