export type MovimientoPrevisto = {
  id: string;
  descripcion: string;
  categoria_id: string | null;
  cuenta_id: string | null;
  tipo: "ingreso" | "gasto" | "traspaso";
  importe_estimado: number;
  importe_min: number | null;
  importe_max: number | null;
  tipo_recurrencia: "unica_vez" | "recurrente";
  periodicidad: "semanal" | "mensual" | "bimensual" | "trimestral" | "semestral" | "anual" | null;
  fecha: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  estado: "activo" | "pausado";
  origen_calculo: "fijo" | "media_categoria";
  // false: transacción esperada (hipoteca, seguro, aportación periódica a inversión). Se
  // cumple tal cual y deja de contar cuando se concilia con su movimiento real.
  // true: presupuesto de categoría (ocio, restaurantes). En el mes en curso pierde el
  // importe esperado en cuanto hay gasto real en esa categoría — ver
  // ocurrenciasPendientesEnMes. Ver migración 0030.
  es_presupuesto?: boolean;
};

export type ConciliacionPeriodo = { previsto_id: string; periodo: string; movimiento_real_id: string };

// Clave "previstoId:YYYY-MM" que identifica una instancia mensual conciliada. Se usa
// tanto para construir el conjunto de periodos ya conciliados (previstoYaMaterializadoEnMes)
// como, en el propio llamador, para localizar la conciliación de un previsto en un mes
// concreto (p. ej. para desvincularla).
export function construirPeriodosConciliados(
  conciliaciones: Pick<ConciliacionPeriodo, "previsto_id" | "periodo">[],
  mesDe: (fecha: string) => string = (f) => f.slice(0, 7)
): Set<string> {
  return new Set(conciliaciones.map((c) => `${c.previsto_id}:${mesDe(c.periodo)}`));
}

// CUÁNTAS conciliaciones tiene cada previsto en cada mes, no si tiene alguna.
//
// La diferencia importa en los previstos semanales. Las aportaciones a inversión son tres
// previstos semanales: conciliar la aportación de la primera semana no significa que el mes
// esté cumplido, quedan otras tres. Con el conjunto de "meses conciliados" a secas, enlazar
// una sola semana borraba el mes entero de la previsión — unos 375 € de aportación que
// desaparecían.
//
// Las conciliaciones antiguas guardaban el día 1 del mes como periodo, así que cuentan como
// una y el comportamiento de los previstos mensuales no cambia.
export function contarConciliacionesPorMes(
  conciliaciones: Pick<ConciliacionPeriodo, "previsto_id" | "periodo">[],
  // A qué mes pertenece la fecha guardada. Importa desde que el periodo es la fecha del
  // movimiento real: una nómina del 28 de agosto pertenece al mes financiero de septiembre,
  // y con el mes natural la conciliación se contaría en agosto y el previsto de septiembre
  // seguiría pendiente.
  mesDe: (fecha: string) => string = (f) => f.slice(0, 7)
): Map<string, number> {
  const cuenta = new Map<string, number>();
  for (const c of conciliaciones) {
    const clave = `${c.previsto_id}:${mesDe(c.periodo)}`;
    cuenta.set(clave, (cuenta.get(clave) ?? 0) + 1);
  }
  return cuenta;
}

// Un previsto puede estar conciliado en varios meses, cada uno potencialmente con un
// movimiento real de categoría distinta (recategorizado a posteriori). Para mostrar
// "la" categoría efectiva de la previsión como definición (no por mes), se usa la del
// movimiento real conciliado más reciente.
export function mapaCategoriaPorPrevistoMasReciente(
  conciliaciones: ConciliacionPeriodo[],
  categoriaPorMovimientoReal: Map<string, string | null>
): Map<string, string | null> {
  const masReciente = new Map<string, ConciliacionPeriodo>();
  for (const c of conciliaciones) {
    const actual = masReciente.get(c.previsto_id);
    if (!actual || c.periodo > actual.periodo) masReciente.set(c.previsto_id, c);
  }

  const resultado = new Map<string, string | null>();
  for (const [previstoId, c] of masReciente) {
    resultado.set(previstoId, categoriaPorMovimientoReal.get(c.movimiento_real_id) ?? null);
  }
  return resultado;
}

export function importeEstimado(
  p: Pick<MovimientoPrevisto, "importe_estimado" | "importe_min" | "importe_max">
): number {
  if (p.importe_min != null && p.importe_max != null) return (p.importe_min + p.importe_max) / 2;
  return Number(p.importe_estimado);
}

// Importe a usar en una proyección: si el previsto es de origen 'media_categoria'
// (nivel 2 — categoría variable sin patrón de descripción propio), se recalcula a
// partir del histórico actual de esa categoría en vez de usar el importe congelado
// al aceptarlo, para que se actualice solo según llega más histórico. Si todavía no
// hay media calculada para esa categoría (p. ej. recién aceptada, sin histórico
// nuevo desde entonces), cae al importe guardado como respaldo.
export function importeEfectivoPrevisto(
  p: Pick<MovimientoPrevisto, "importe_estimado" | "importe_min" | "importe_max" | "origen_calculo" | "categoria_id" | "tipo">,
  mediaPorCategoria: Map<string, number> = new Map()
): number {
  if (p.origen_calculo === "media_categoria" && p.categoria_id) {
    const media = mediaPorCategoria.get(`${p.tipo}:${p.categoria_id}`);
    if (media !== undefined) return media;
  }
  return importeEstimado(p);
}

// Nº de ocurrencias semanales (cada 7 días desde fechaInicio) que caen entre `desde` y
// `hasta` (inclusive), sin contar las posteriores a fechaFin si la hay. A diferencia del
// resto de periodicidades (una vez cada N meses), semanal puede dar varias ocurrencias en
// un mismo mes (normalmente 4, a veces 5).
function fechasSemanales(fechaInicio: Date, fechaFin: Date | null, desde: Date, hasta: Date): Date[] {
  const inicioEfectivo = fechaInicio > desde ? fechaInicio : desde;
  const diasDesdeInicio = Math.round((inicioEfectivo.getTime() - fechaInicio.getTime()) / 86400000);
  const resto = ((diasDesdeInicio % 7) + 7) % 7;
  const cursor = new Date(inicioEfectivo);
  if (resto !== 0) cursor.setDate(cursor.getDate() + (7 - resto));

  const fechas: Date[] = [];
  while (cursor <= hasta) {
    if (!fechaFin || cursor <= fechaFin) fechas.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 7);
  }
  return fechas;
}

// Días (AAAA-MM-DD, inclusive) que abarca un mes. Sin él, el mes natural. Con el mes
// financiero activo se pasa el periodo de nómina a nómina: un previsto semanal se cumple
// las semanas que caen en el periodo, no las del mes natural (con el mes del 26-11 al
// 24-12, el miércoles 30-12 es del periodo siguiente, y contarlo aquí sumaba una quinta
// aportación que nunca iba a llegar en este mes).
export type RangoDeMes = (year: number, month: number) => { desde: string; hasta: string };

function rangoSemanal(year: number, month: number, rangoDe?: RangoDeMes): { desde: Date; hasta: Date } {
  if (!rangoDe) return { desde: new Date(year, month - 1, 1), hasta: new Date(year, month, 0) };
  const r = rangoDe(year, month);
  return { desde: new Date(`${r.desde}T00:00:00`), hasta: new Date(`${r.hasta}T00:00:00`) };
}

function semanalesDelMes(p: MovimientoPrevisto, year: number, month: number, rangoDe?: RangoDeMes): Date[] {
  if (!p.fecha_inicio) return [];
  const inicio = new Date(`${p.fecha_inicio}T00:00:00`);
  const fin = p.fecha_fin ? new Date(`${p.fecha_fin}T00:00:00`) : null;
  const { desde, hasta } = rangoSemanal(year, month, rangoDe);
  return fechasSemanales(inicio, fin, desde, hasta);
}

// ¿Aplica este movimiento previsto al mes (year, month 1-12) indicado?
export function previstoAplicaEnMes(p: MovimientoPrevisto, year: number, month: number, rangoDe?: RangoDeMes): boolean {
  if (p.estado !== "activo") return false;

  if (p.tipo_recurrencia === "unica_vez") {
    if (!p.fecha) return false;
    const f = new Date(`${p.fecha}T00:00:00`);
    return f.getFullYear() === year && f.getMonth() + 1 === month;
  }

  if (!p.fecha_inicio) return false;
  // Semanal: decide el día exacto de cada ocurrencia, no el mes de inicio y fin (con el mes
  // financiero, un semanal que empieza el 28-11 ya cae en el mes de diciembre).
  if (p.periodicidad === "semanal") return semanalesDelMes(p, year, month, rangoDe).length > 0;
  const inicio = new Date(`${p.fecha_inicio}T00:00:00`);
  const inicioYM = inicio.getFullYear() * 12 + inicio.getMonth();
  const actualYM = year * 12 + (month - 1);
  if (actualYM < inicioYM) return false;

  if (p.fecha_fin) {
    const fin = new Date(`${p.fecha_fin}T00:00:00`);
    const finYM = fin.getFullYear() * 12 + fin.getMonth();
    if (actualYM > finYM) return false;
  }

  if (p.periodicidad === "mensual") return true;
  if (p.periodicidad === "bimensual") return (actualYM - inicioYM) % 2 === 0;
  if (p.periodicidad === "trimestral") return (actualYM - inicioYM) % 3 === 0;
  if (p.periodicidad === "semestral") return (actualYM - inicioYM) % 6 === 0;
  if (p.periodicidad === "anual") return inicio.getMonth() + 1 === month;

  return false;
}

// Nº de veces que un previsto cae dentro del mes indicado. Para todas las
// periodicidades salvo semanal es como mucho 1 (previstoAplicaEnMes ya decide si esa
// única ocurrencia cae o no en el mes); semanal puede dar varias, y el importe
// introducido se entiende como el de UNA semana, así que hay que multiplicarlo por
// esta cantidad para obtener el total del mes.
export function ocurrenciasEnMes(p: MovimientoPrevisto, year: number, month: number, rangoDe?: RangoDeMes): number {
  if (!previstoAplicaEnMes(p, year, month, rangoDe)) return 0;
  if (p.tipo_recurrencia === "unica_vez" || p.periodicidad !== "semanal") return 1;
  return semanalesDelMes(p, year, month, rangoDe).length;
}

// ¿Ya se materializó este previsto para el mes (year, month) indicado? Es decir, ¿existe
// una conciliación suya para ese periodo concreto? Sirve para no contar dos veces un mes
// que mezcla lo ya ocurrido (reflejado en el saldo real) con lo previsto para lo que
// falta: si ya se concilió ese mes, su importe ya está dentro del saldo real de partida y
// no debe volver a sumarse como previsión. Cada mes se concilia de forma independiente
// (construirPeriodosConciliados), así que conciliar uno no afecta a los demás.
export function previstoYaMaterializadoEnMes(
  previstoId: string,
  year: number,
  month: number,
  periodosConciliados: Set<string>
): boolean {
  const clave = `${previstoId}:${year}-${String(month).padStart(2, "0")}`;
  return periodosConciliados.has(clave);
}

// Previstos recurrentes o de única vez que podrían corresponder a un movimiento (al
// importar o dar de alta a mano): mismo tipo, misma categoría exacta, aplicable en el
// mes de la fecha del movimiento, e importe "parecido". Puede haber más de un
// candidato (ambigüedad) — el llamador decide cómo resolverlo (p. ej. mostrando un
// desplegable con todos y dejando "sin vincular" como opción por defecto), nunca se
// elige uno automáticamente aquí.
export function previstosCoincidentes(
  movimiento: { fecha: string; tipo: "ingreso" | "gasto"; categoria_id: string | null; importe: number },
  previstos: MovimientoPrevisto[],
  // A qué mes pertenece la fecha. Tiene que ser el mes FINANCIERO, no el natural.
  //
  // El caso que lo obliga es la nómina: el previsto "Nómina" empieza el 1 de septiembre y
  // la nómina de septiembre se cobra el 28 de agosto. Evaluado contra agosto natural, el
  // previsto todavía no había empezado y el movimiento no encontraba con qué emparejarse:
  // no se conciliaba y septiembre lo contaba dos veces, una en el saldo real y otra como
  // previsión pendiente. Con el mes financiero, el 28 de agosto ya es septiembre y encaja.
  mesDe: (fecha: string) => string = (fecha) => fecha.slice(0, 7),
  categoriaEfectiva: (id: string) => string = (id) => id
): MovimientoPrevisto[] {
  if (movimiento.categoria_id === null) return [];

  const mes = mesDe(movimiento.fecha);
  const year = Number(mes.slice(0, 4));
  const month = Number(mes.slice(5, 7));
  const importeAbs = Math.abs(movimiento.importe);

  return previstos.filter((p) => {
    // Un presupuesto de categoría no representa una transacción concreta, así que nunca se
    // empareja con un movimiento: lo que lo apaga es que su categoría tenga gasto real ese
    // mes (ver ocurrenciasPendientesEnMes). Emparejarlo sería tratarlo como un recibo.
    if (p.es_presupuesto) return false;
    if (p.tipo !== movimiento.tipo) return false;
    if (!categoriaCoincideConPrevisto(movimiento.categoria_id, p.categoria_id, categoriaEfectiva)) return false;
    if (!previstoAplicaEnMes(p, year, month)) return false;

    if (p.importe_min != null && p.importe_max != null) {
      const margen = (p.importe_max - p.importe_min) * 0.15;
      return importeAbs >= p.importe_min - margen && importeAbs <= p.importe_max + margen;
    }

    const estimado = importeEstimado(p);
    const tolerancia = Math.max(estimado * 0.3, 20);
    return Math.abs(importeAbs - estimado) <= tolerancia;
  });
}

// Categoría "real" de una previsión: si ya está conciliada con algún movimiento real,
// manda la categoría de ese movimiento (puede haberse categorizado o corregido después
// de crear la previsión), no la que tenía la previsión al crearse. Evita el bug de
// mostrar "Sin categoría" para una previsión ya vinculada a una transacción
// categorizada. `categoriaPorPrevisto` ya resuelve, por previsto, la categoría de su
// conciliación más reciente (mapaCategoriaPorPrevistoMasReciente).
export function categoriaEfectivaId(
  previsto: Pick<MovimientoPrevisto, "id" | "categoria_id">,
  categoriaPorPrevisto: Map<string, string | null>
): string | null {
  const categoriaConciliada = categoriaPorPrevisto.get(previsto.id);
  return categoriaConciliada !== undefined ? categoriaConciliada : previsto.categoria_id;
}

export type CategoriaInfo = { id: string; nombre: string; categoria_padre_id: string | null };

export type FilaDiagnostico = {
  categoriaId: string;
  nombre: string;
  importesPorMes: number[];
  mediaPorMes: boolean[];
  subfilas: FilaDiagnostico[];
};

const SIN_CATEGORIA_CLAVE = "__sin_categoria__";
const INTERESES_CLAVE = "__intereses__";

// Tabla de diagnóstico de la previsión: para cada mes del horizonte, agrega el
// importe previsto por categoría padre (sumando sus subcategorías), dejando el
// desglose por subcategoría disponible para las filas expandibles. Sirve para ver de
// un vistazo qué está aplicando el motor de previsión mes a mes y detectar huecos o
// duplicados, combinando movimientos previstos (manuales y automáticos, incluida la
// cuota de deuda), la previsión de intereses de cuentas remuneradas, y el nivel 2
// (media histórica por categoría, recalculada vía `mediaPorCategoria` en vez del
// importe congelado al aceptar la sugerencia). `mediaPorMes` marca, celda a celda, si
// el importe mostrado viene de una media variable (nivel 2) para poder distinguirlo
// visualmente de un ítem fijo (nivel 1, manual o deuda).
export function construirDiagnosticoPrevision(
  previstos: MovimientoPrevisto[],
  meses: { year: number; month: number }[],
  categorias: CategoriaInfo[],
  interesesPorMes: Map<string, number> = new Map(),
  mediaPorCategoria: Map<string, number> = new Map()
): FilaDiagnostico[] {
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const padreDe = new Map(categorias.map((c) => [c.id, c.categoria_padre_id]));

  const directoPorCategoria = new Map<string, number[]>();
  const esMediaPorCategoria = new Map<string, boolean[]>();
  const filaDirecta = (clave: string): number[] => {
    if (!directoPorCategoria.has(clave)) directoPorCategoria.set(clave, meses.map(() => 0));
    return directoPorCategoria.get(clave)!;
  };
  const filaEsMedia = (clave: string): boolean[] => {
    if (!esMediaPorCategoria.has(clave)) esMediaPorCategoria.set(clave, meses.map(() => false));
    return esMediaPorCategoria.get(clave)!;
  };

  for (const p of previstos) {
    if (p.tipo === "traspaso") continue;
    const clave = p.categoria_id ?? SIN_CATEGORIA_CLAVE;
    const fila = filaDirecta(clave);
    const filaMedia = filaEsMedia(clave);
    const signo = p.tipo === "ingreso" ? 1 : -1;
    const esMedia = p.origen_calculo === "media_categoria";
    meses.forEach((mes, i) => {
      const ocurrencias = ocurrenciasEnMes(p, mes.year, mes.month);
      if (ocurrencias === 0) return;
      fila[i] += signo * importeEfectivoPrevisto(p, mediaPorCategoria) * ocurrencias;
      if (esMedia) filaMedia[i] = true;
    });
  }

  if (interesesPorMes.size > 0) {
    const fila = filaDirecta(INTERESES_CLAVE);
    meses.forEach((mes, i) => {
      fila[i] += interesesPorMes.get(`${mes.year}-${mes.month}`) ?? 0;
    });
  }

  const nombreDe = (clave: string): string => {
    if (clave === SIN_CATEGORIA_CLAVE) return "Sin categoría";
    if (clave === INTERESES_CLAVE) return "Intereses (cuentas remuneradas)";
    return nombreCategoria.get(clave) ?? "Categoría eliminada";
  };

  const esPseudoCategoria = (clave: string) => clave === SIN_CATEGORIA_CLAVE || clave === INTERESES_CLAVE;

  const clavesConDatos = Array.from(directoPorCategoria.keys());
  const clavesPadre = new Set(
    clavesConDatos.map((clave) => (esPseudoCategoria(clave) ? clave : padreDe.get(clave) ?? clave))
  );

  const filas: FilaDiagnostico[] = Array.from(clavesPadre).map((padreClave) => {
    const subfilas: FilaDiagnostico[] = clavesConDatos
      .filter((clave) => clave !== padreClave && !esPseudoCategoria(clave) && padreDe.get(clave) === padreClave)
      .map((clave) => ({
        categoriaId: clave,
        nombre: nombreDe(clave),
        importesPorMes: filaDirecta(clave),
        mediaPorMes: filaEsMedia(clave),
        subfilas: [],
      }));

    const importePropio = directoPorCategoria.get(padreClave) ?? meses.map(() => 0);
    const mediaPropia = esMediaPorCategoria.get(padreClave) ?? meses.map(() => false);
    const importesPorMes = meses.map(
      (_, i) => importePropio[i] + subfilas.reduce((suma, hijo) => suma + hijo.importesPorMes[i], 0)
    );
    const mediaPorMes = meses.map((_, i) => mediaPropia[i] || subfilas.some((hijo) => hijo.mediaPorMes[i]));

    return { categoriaId: padreClave, nombre: nombreDe(padreClave), importesPorMes, mediaPorMes, subfilas };
  });

  // Orden por defecto (tanda 5, mejora 7): ingresos antes que gastos. Una categoría
  // no está ligada a un único tipo, así que se agrupa por el signo del total del
  // periodo (positivo = se comporta como ingreso, negativo = como gasto); dentro de
  // cada grupo, alfabético como ya hacía antes.
  const sumaTotal = (fila: FilaDiagnostico) => fila.importesPorMes.reduce((s, v) => s + v, 0);
  return filas.sort((a, b) => {
    const grupoA = sumaTotal(a) >= 0 ? 0 : 1;
    const grupoB = sumaTotal(b) >= 0 ? 0 : 1;
    if (grupoA !== grupoB) return grupoA - grupoB;
    return a.nombre.localeCompare(b.nombre);
  });
}

// Mes desde el que se cuenta. Con el mes financiero activo NO es el mes natural de hoy:
// a partir del día en que entra la nómina ya se está viviendo el mes siguiente, y tanto el
// histórico como la previsión tienen que arrancar ahí. Ver lib/mesFinanciero.ts.
export type MesAncla = { year: number; month: number };

function anclaODeHoy(ancla?: MesAncla): Date {
  if (ancla) return new Date(ancla.year, ancla.month - 1, 1);
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
}

export function generarMeses(n: number, ancla?: MesAncla): { year: number; month: number; label: string }[] {
  const base = anclaODeHoy(ancla);
  const meses = [];

  for (let i = 0; i < n; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
    const raw = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(d);
    meses.push({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      label: raw.charAt(0).toUpperCase() + raw.slice(1),
    });
  }

  return meses;
}

// n meses anteriores al mes actual, en orden cronológico ascendente (el más antiguo
// primero, terminando justo antes del mes actual) — para la vista histórica del
// Planificador, complementaria a `generarMeses`.
//
// El último de la lista es el ÚLTIMO MES CERRADO, y su cierre es la referencia contra la
// que se compara el saldo de hoy. Por eso importa que el ancla sea el mes financiero en
// curso y no el natural: a finales de mes, cuando ya ha entrado la nómina del siguiente,
// anclar en el natural se saltaría un mes entero y compararía contra un cierre de hace
// seis semanas.
export function generarMesesHaciaAtras(n: number, ancla?: MesAncla): { year: number; month: number; label: string }[] {
  const base = anclaODeHoy(ancla);
  const meses = [];

  for (let i = n; i >= 1; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const raw = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(d);
    meses.push({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      label: raw.charAt(0).toUpperCase() + raw.slice(1),
    });
  }

  return meses;
}

// Cuántas ocurrencias de un previsto siguen PENDIENTES en un mes: lo único que debe sumarse
// a una proyección que arranca del saldo real de hoy.
//
// Descuenta tres cosas, en este orden:
//
// 1. Lo que no aplica en ese mes (periodicidad, fechas de inicio y fin, estado).
// 2. Lo ya conciliado. Un movimiento real conciliado ya está dentro del saldo de partida;
//    volver a sumarlo como previsión lo contaría dos veces. Se descuenta por OCURRENCIAS,
//    no por mes, para que los semanales no desaparezcan enteros al conciliar una semana.
// 3. Si es un presupuesto de categoría y ese mes ya tiene gasto real en su categoría, no
//    aporta nada: el mes vale lo real. Los meses futuros no tienen gasto real, así que
//    siguen valiendo el presupuesto.
//
// Un gasto puntual extra —una inversión que apetece hacer, una amortización -- NO se
// confunde con el previsto: no lo concilia nadie por importe distinto, así que el previsto
// sigue pendiente y el extra ya está en el saldo. Los dos suman, que es lo correcto.
export function ocurrenciasPendientesEnMes(
  p: MovimientoPrevisto,
  year: number,
  month: number,
  opciones: {
    conciliacionesPorMes?: Map<string, number>;
    // Claves "categoriaId:YYYY-MM" de las categorías con movimiento real en ese mes. Cada
    // movimiento aporta DOS claves: la de su propia categoría y la de su padre. Así un
    // presupuesto puesto sobre "Ocio" lo apaga el gasto en "Restaurantes" (que es hija
    // suya), y uno puesto sobre "Restaurantes" solo lo apaga el gasto en Restaurantes.
    // Resolver los dos lados al padre haría lo segundo imposible.
    categoriasConMovimiento?: ReadonlySet<string>;
    // Periodo de cada mes para los semanales (el mes financiero). Sin él, el mes natural.
    rangoDe?: RangoDeMes;
  } = {}
): number {
  const { conciliacionesPorMes = new Map(), categoriasConMovimiento = new Set<string>(), rangoDe } = opciones;

  const total = ocurrenciasEnMes(p, year, month, rangoDe);
  if (total === 0) return 0;

  const mesClave = `${year}-${String(month).padStart(2, "0")}`;

  if (p.es_presupuesto) {
    if (p.categoria_id && categoriasConMovimiento.has(`${p.categoria_id}:${mesClave}`)) return 0;
    return total;
  }

  const conciliadas = conciliacionesPorMes.get(`${p.id}:${mesClave}`) ?? 0;
  return Math.max(total - conciliadas, 0);
}

/**
 * ¿Puede este movimiento corresponder a esta previsión, mirando solo la categoría?
 *
 * La coincidencia es ASIMÉTRICA a propósito: vale la categoría exacta, o que la del
 * movimiento cuelgue de la de la previsión. No vale al revés, ni "las dos comparten padre".
 *
 * Resolver los dos lados al padre parecía lo elegante y era mucho peor: "Pago Hipoteca
 * Pablo", "Comunidad Marta", "Comunidad Pablo" y "Alquiler" son todas hijas de "Vivienda",
 * así que la previsión del alquiler ofrecía como candidatos el recibo de la comunidad y la
 * cuota de la hipoteca. Una conciliación equivocada descuadra el mes entero, así que aquí
 * conviene quedarse corto antes que pasarse.
 */
export function categoriaCoincideConPrevisto(
  categoriaMovimiento: string | null,
  categoriaPrevisto: string | null,
  categoriaEfectiva: (id: string) => string = (id) => id
): boolean {
  if (categoriaMovimiento === null || categoriaPrevisto === null) return false;
  if (categoriaMovimiento === categoriaPrevisto) return true;
  return categoriaEfectiva(categoriaMovimiento) === categoriaPrevisto;
}

// ============================================================================
// Tanda 16: fechas concretas de un previsto dentro de un mes, para la vista calendario.
// ============================================================================

function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Los días (AAAA-MM-DD) en que cae un previsto en el mes (year, month 1-12). Para las
// periodicidades de "una vez cada N meses" es el mismo día del mes que fecha_inicio,
// recortado al último día si el mes es más corto (un previsto del 31 cae el 30 en junio y
// el 28 o 29 en febrero). Semanal da cada 7 días desde fecha_inicio. Única vez, su fecha.
// El número de fechas coincide siempre con ocurrenciasEnMes.
export function fechasPrevistoEnMes(p: MovimientoPrevisto, year: number, month: number): string[] {
  const n = ocurrenciasEnMes(p, year, month);
  if (n === 0) return [];

  if (p.tipo_recurrencia === "unica_vez") return p.fecha ? [p.fecha] : [];
  if (!p.fecha_inicio) return [];

  const inicio = new Date(`${p.fecha_inicio}T00:00:00`);
  const ultimoDia = new Date(year, month, 0).getDate();

  if (p.periodicidad === "semanal") return semanalesDelMes(p, year, month).map(isoLocal);

  const dia = Math.min(inicio.getDate(), ultimoDia);
  return [`${year}-${String(month).padStart(2, "0")}-${String(dia).padStart(2, "0")}`];
}
