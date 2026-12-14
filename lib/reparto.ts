// Glosario v2, mejora 5: reparto de los ingresos por porcentajes y metas de compra.
//
// El usuario define sus apartados (nombre, porcentaje y tipo) y suman 100 %:
//   - gasto: necesario, caprichos… Cada categoría de gasto va a uno.
//   - inversion: aportaciones (suman) y rescates (restan), por categoría y por los
//     movimientos de inversión importados.
//   - metas: el dinero de las metas de compra. Se mide con los traspasos netos hacia las
//     cuentas de caprichos (los de fuera hacia caprichos suman; entre caprichos no aportan;
//     los que salen restan).
//   - ahorro: lo que queda. No lleva categorías.
// El porcentaje de cada apartado es el objetivo; lo real se compara con él.

export type TipoApartado = "gasto" | "metas" | "ahorro" | "inversion";

export type Apartado = { id?: string; nombre: string; porcentaje: number; tipo: TipoApartado };

export const TIPOS_APARTADO: { valor: TipoApartado; etiqueta: string }[] = [
  { valor: "gasto", etiqueta: "Gasto" },
  { valor: "metas", etiqueta: "Metas de compra" },
  { valor: "ahorro", etiqueta: "Ahorro" },
  { valor: "inversion", etiqueta: "Inversión" },
];

// El reparto que la app ya tenía puesto (la regla 50/30/20 de Inicio e Informes). Es solo
// el punto de partida del formulario: no se guarda hasta que el usuario lo confirma.
export const REPARTO_POR_DEFECTO: Apartado[] = [
  { nombre: "Necesario", porcentaje: 50, tipo: "gasto" },
  { nombre: "Caprichos", porcentaje: 30, tipo: "gasto" },
  { nombre: "Ahorro", porcentaje: 20, tipo: "ahorro" },
];

const r2 = (v: number) => Math.round(v * 100) / 100;

export function sumaPorcentajes(apartados: Pick<Apartado, "porcentaje">[]): number {
  return r2(apartados.reduce((s, a) => s + Number(a.porcentaje || 0), 0));
}

// Mismas reglas que `guardar_reparto` en la base de datos, para dar el motivo antes.
export function validarApartados(apartados: Apartado[]): string | null {
  if (apartados.length === 0) return "El reparto necesita al menos un apartado.";
  const nombres = new Set<string>();
  for (const a of apartados) {
    const nombre = a.nombre.trim();
    if (!nombre) return "Cada apartado necesita un nombre.";
    if (nombres.has(nombre.toLowerCase())) return `Hay dos apartados que se llaman «${nombre}».`;
    nombres.add(nombre.toLowerCase());
    if (!Number.isFinite(a.porcentaje) || a.porcentaje < 0 || a.porcentaje > 100) {
      return `El porcentaje de «${nombre}» tiene que estar entre 0 y 100.`;
    }
  }
  for (const tipo of ["metas", "ahorro", "inversion"] as const) {
    if (apartados.filter((a) => a.tipo === tipo).length > 1) {
      const etiqueta = TIPOS_APARTADO.find((t) => t.valor === tipo)!.etiqueta.toLowerCase();
      return `Solo puede haber un apartado de ${etiqueta}.`;
    }
  }
  const suma = sumaPorcentajes(apartados);
  if (Math.abs(suma - 100) > 0.001) return `Los porcentajes tienen que sumar 100 % (ahora suman ${suma} %).`;
  return null;
}

// -----------------------------------------------------------------------------------------
// Apartado de cada categoría
// -----------------------------------------------------------------------------------------

export type CategoriaReparto = {
  id: string;
  nombre?: string;
  categoria_padre_id: string | null;
  es_categoria_inversion: boolean;
  bloque: "ingreso" | "necesario" | "capricho" | null;
  apartado_id: string | null;
};

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Criterio con el que la app propone el apartado de cada categoría (lo revisa el usuario
// antes de aplicarlo):
//   1. Ingresos (bloque «ingreso»): sin apartado. Son la base del reparto.
//   2. Categoría de inversión → el apartado de inversión, si existe.
//   3. Bloque de la regla 50/30/20 (necesario / caprichos) → el apartado de gasto cuyo
//      nombre lo recuerde («necesari», «básic», «fij» para necesario; «capricho», «desea»,
//      «ocio» para caprichos). Si no hay ninguno así, el primer apartado de gasto.
//   4. Sin bloque: sin apartado (queda «sin apartado» hasta que el usuario lo elija).
// Una subcategoría sin bloque propio usa el de su madre, como en la regla 50/30/20.
export function proponerApartado(
  categoria: CategoriaReparto,
  padre: CategoriaReparto | undefined,
  lista: (Apartado & { id: string })[]
): string | null {
  const esInversion = categoria.es_categoria_inversion || padre?.es_categoria_inversion === true;
  const bloque = categoria.bloque ?? padre?.bloque ?? null;
  if (bloque === "ingreso") return null;
  if (esInversion) return lista.find((a) => a.tipo === "inversion")?.id ?? null;
  if (!bloque) return null;
  const deGasto = lista.filter((a) => a.tipo === "gasto");
  if (deGasto.length === 0) return null;
  const pistas = bloque === "necesario" ? ["necesari", "basic", "fij", "esencial"] : ["capricho", "desea", "ocio", "gusto"];
  const porNombre = deGasto.find((a) => pistas.some((p) => normalizar(a.nombre).includes(p)));
  return (porNombre ?? deGasto[0]).id;
}

// Apartado con el que cuenta cada categoría: el suyo o, si no tiene, el de su madre.
export function resolverApartados(categorias: CategoriaReparto[]): (categoriaId: string | null) => string | null {
  const porId = new Map(categorias.map((c) => [c.id, c]));
  return (categoriaId) => {
    if (!categoriaId) return null;
    const c = porId.get(categoriaId);
    if (!c) return null;
    if (c.apartado_id) return c.apartado_id;
    const padre = c.categoria_padre_id ? porId.get(c.categoria_padre_id) : undefined;
    return padre?.apartado_id ?? null;
  };
}

export function esCategoriaIngreso(categorias: CategoriaReparto[]): (categoriaId: string | null) => boolean {
  const porId = new Map(categorias.map((c) => [c.id, c]));
  return (categoriaId) => {
    if (!categoriaId) return false;
    const c = porId.get(categoriaId);
    if (!c) return false;
    const padre = c.categoria_padre_id ? porId.get(c.categoria_padre_id) : undefined;
    return (c.bloque ?? padre?.bloque) === "ingreso";
  };
}

// -----------------------------------------------------------------------------------------
// Reparto real de un periodo
// -----------------------------------------------------------------------------------------

export type ApunteApartado = {
  categoria_id: string | null;
  importe: number; // con signo: positivo entra, negativo sale
  cuenta_id?: string | null;
  tipo?: string | null; // gasto, ingreso, traspaso, inversion
};

export type RepartoApartados = {
  ingresos: number;
  porApartado: Record<string, number>; // en positivo lo que se va a cada apartado
  sinApartado: number;
  ahorro: number; // ingresos − todo lo demás
};

// Reparte los movimientos de un periodo entre los apartados.
//   - Saldos netos (glosario v2, decisión de Pablo del 14-12-2026): cada categoría y cada
//     subcategoría se netea dentro del periodo. Si su neto es positivo cuenta como ingreso
//     por ese importe; si es negativo, como gasto de su apartado. Así un reembolso resta del
//     gasto de su categoría (Alimentación: 190 € de gasto y 140 € de reembolso es un gasto de
//     50 €) y unas dietas con neto positivo son ingreso, sin mirar el tipo de la categoría.
//     El periodo es el que se pase: hasta hoy, o hasta hoy más lo pendiente para el cierre.
//   - Traspasos: solo cuentan los de las cuentas de caprichos, para el apartado de metas.
//     Sumando todas sus patas en esas cuentas, un traspaso entre dos cuentas de caprichos
//     se anula solo, uno que entra suma y uno que sale resta.
//   - Lo demás que pasa dentro de una cuenta de caprichos (la compra de una meta, sus
//     intereses…) no cuenta: es dinero que ya se repartió al traspasarlo.
//   - Inversión: los movimientos de inversión sin categoría (importados del bróker) y los de
//     categorías asignadas al apartado de inversión van a ese apartado con su signo: la
//     aportación (sale dinero) suma y el rescate (entra) resta. No se netean como ingreso.
//   - Sin categoría: «sin apartado», con su signo (no se sabe si es ingreso o gasto).
export function repartirPorApartados(
  apuntes: ApunteApartado[],
  apartados: (Apartado & { id: string })[],
  apartadoDe: (categoriaId: string | null) => string | null,
  cuentasCaprichos: ReadonlySet<string> = new Set(),
  ingresosExtra = 0
): RepartoApartados {
  const porApartado: Record<string, number> = Object.fromEntries(apartados.map((a) => [a.id, 0]));
  const metas = apartados.find((a) => a.tipo === "metas");
  const inversion = apartados.find((a) => a.tipo === "inversion");
  const ahorro = apartados.find((a) => a.tipo === "ahorro");
  let ingresos = ingresosExtra;
  let sinApartado = 0;
  const netoPorCategoria = new Map<string, number>();

  for (const a of apuntes) {
    const importe = Number(a.importe);
    const enCaprichos = Boolean(a.cuenta_id && cuentasCaprichos.has(a.cuenta_id));
    if (a.tipo === "traspaso") {
      if (enCaprichos && metas) porApartado[metas.id] += importe;
      continue;
    }
    if (enCaprichos) continue;
    if (!a.categoria_id) {
      if (a.tipo === "inversion" && inversion) porApartado[inversion.id] -= importe;
      else sinApartado -= importe;
      continue;
    }
    const id = apartadoDe(a.categoria_id);
    if (inversion && id === inversion.id) {
      porApartado[inversion.id] -= importe;
      continue;
    }
    netoPorCategoria.set(a.categoria_id, (netoPorCategoria.get(a.categoria_id) ?? 0) + importe);
  }

  for (const [categoriaId, neto] of netoPorCategoria) {
    if (neto > 0) {
      ingresos += neto;
      continue;
    }
    const id = apartadoDe(categoriaId);
    if (id && id in porApartado) porApartado[id] -= neto;
    else sinApartado -= neto;
  }

  const repartido = Object.entries(porApartado)
    .filter(([id]) => id !== ahorro?.id)
    .reduce((s, [, v]) => s + v, 0);
  const restante = ingresos - repartido - sinApartado;
  if (ahorro) porApartado[ahorro.id] = restante;
  return { ingresos, porApartado, sinApartado, ahorro: restante };
}

// -----------------------------------------------------------------------------------------
// Historial: qué reparto estaba vigente
// -----------------------------------------------------------------------------------------

export type CambioReparto = { vigente_desde: string; apartados: (Apartado & { id: string })[] };

// El reparto vigente en un momento: el último guardado en o antes de esa fecha. Antes del
// primero no hay reparto (cuenta desde que se configura, sin ir hacia atrás).
export function repartoVigente(cambios: CambioReparto[], fecha: string): CambioReparto | null {
  let vigente: CambioReparto | null = null;
  for (const c of cambios) {
    if (c.vigente_desde.slice(0, 10) <= fecha && (!vigente || c.vigente_desde > vigente.vigente_desde)) vigente = c;
  }
  return vigente;
}

// -----------------------------------------------------------------------------------------
// Objetivos mensuales y metas de compra
// -----------------------------------------------------------------------------------------

// Ingresos medios esperados: la media de los 12 primeros meses de la previsión.
export function ingresosMediosEsperados(ingresosPorMes: number[]): number {
  const doce = ingresosPorMes.slice(0, 12);
  if (doce.length === 0) return 0;
  return r2(doce.reduce((s, v) => s + v, 0) / doce.length);
}

export function objetivoMensual(porcentaje: number, ingresosMedios: number): number {
  return r2((Math.max(0, ingresosMedios) * porcentaje) / 100);
}

// Traspaso neto hacia las cuentas de caprichos (para comparar con el objetivo de metas).
export function traspasadoACaprichos(
  movimientos: { cuenta_id: string; importe: number; tipo: string }[],
  cuentasCaprichos: ReadonlySet<string>
): number {
  return r2(
    movimientos
      .filter((m) => m.tipo === "traspaso" && cuentasCaprichos.has(m.cuenta_id))
      .reduce((s, m) => s + Number(m.importe), 0)
  );
}

export type EstadoMeta = "activa" | "comprada" | "cancelada";
export type Meta = {
  id: string;
  nombre: string;
  precio: number;
  ambito: "personal" | "conjunto";
  estado: EstadoMeta;
  importe_compra?: number | null;
  comprada_en?: string | null;
};

// Una meta activa está aprobada cuando el fondo de su vista cubre su precio. Cada meta se
// compara con el fondo entero: dos metas pueden estar aprobadas a la vez y, al comprar una,
// el fondo baja y la otra se recalcula sola.
export function metaAprobada(meta: Pick<Meta, "estado" | "precio">, fondo: number): boolean {
  return meta.estado === "activa" && fondo >= Number(meta.precio) - 0.005;
}

// Mes (índice desde el actual, 0 = este mes) en que el fondo llegaría al precio: el fondo
// de hoy, más lo que la previsión espera en las cuentas de caprichos, más el objetivo
// mensual de metas traspasado cada mes. Null si en el horizonte no llega.
export function mesEstimadoMeta(
  precio: number,
  fondoActual: number,
  objetivoMensualMetas: number,
  flujoPrevistoCaprichos: number[] = [],
  horizonte = 360
): number | null {
  if (fondoActual >= precio) return 0;
  let fondo = fondoActual;
  for (let i = 0; i < horizonte; i++) {
    fondo += objetivoMensualMetas + (flujoPrevistoCaprichos[i] ?? 0);
    if (fondo >= precio - 0.005) return i;
  }
  return null;
}

// -----------------------------------------------------------------------------------------
// Movimientos de una selección de cuentas, preparados para el reparto por apartados
// -----------------------------------------------------------------------------------------

// Como filtrarMovimientosPorCuentasSeleccionadas (lib/informes.ts), salvo en los traspasos
// de las cuentas de caprichos, que se quedan como traspaso para que cuenten en el apartado
// de metas (si no, el traspaso de la nómina a caprichos se anularía por interno y el
// apartado de metas saldría siempre a cero). El resto de traspasos: si la otra pata también
// está en la selección se anulan; si no, cuentan como entrada o salida sin categoría.
export function apuntesParaApartados<
  T extends { cuenta_id: string; tipo: string; importe: number; traspaso_grupo_id: string | null }
>(movimientos: T[], seleccionadas: ReadonlySet<string>, cuentasCaprichos: ReadonlySet<string>): T[] {
  const cuentasPorGrupo = new Map<string, Set<string>>();
  for (const m of movimientos) {
    if (m.tipo !== "traspaso" || !m.traspaso_grupo_id) continue;
    if (!cuentasPorGrupo.has(m.traspaso_grupo_id)) cuentasPorGrupo.set(m.traspaso_grupo_id, new Set());
    cuentasPorGrupo.get(m.traspaso_grupo_id)!.add(m.cuenta_id);
  }
  const resultado: T[] = [];
  for (const m of movimientos) {
    if (!seleccionadas.has(m.cuenta_id)) continue;
    if (m.tipo !== "traspaso" || cuentasCaprichos.has(m.cuenta_id)) {
      resultado.push(m);
      continue;
    }
    const otras = m.traspaso_grupo_id
      ? Array.from(cuentasPorGrupo.get(m.traspaso_grupo_id) ?? []).filter((c) => c !== m.cuenta_id)
      : [];
    if (otras.length > 0 && otras.every((c) => seleccionadas.has(c))) continue;
    resultado.push({ ...m, tipo: Number(m.importe) >= 0 ? "ingreso" : "gasto" });
  }
  return resultado;
}

export function sumarRepartosApartados(a: RepartoApartados, b: RepartoApartados): RepartoApartados {
  const porApartado: Record<string, number> = { ...a.porApartado };
  for (const [id, v] of Object.entries(b.porApartado)) porApartado[id] = (porApartado[id] ?? 0) + v;
  return {
    ingresos: a.ingresos + b.ingresos,
    porApartado,
    sinApartado: a.sinApartado + b.sinApartado,
    ahorro: a.ahorro + b.ahorro,
  };
}

// ---------------------------------------------------------------------------------------
// Glosario v2, mejora 6 (decisiones de Pablo, 14-12-2026): la Home, en "cómo va el mes",
// enseña una línea por apartado con SOLO lo que sobra o falta para su objetivo, y una cifra
// grande: "puedes gastar X € hasta la nómina".
//
// - El objetivo de cada apartado es su porcentaje de lo que YA ha entrado en el periodo (no
//   de los ingresos previstos: con ingresos por entrar, el objetivo saldría inflado y
//   dejaría gastar más de lo que se tiene).
// - Apartados de gasto: el objetivo es un tope. Sobra lo que queda por gastar (verde, "+");
//   si se ha pasado, falta (rojo, "−").
// - Ahorro, inversión y metas de compra: el objetivo es una meta. Si ya se ha llegado, sobra
//   (verde, "+"); mientras falta por aportar, es algo pendiente, no un fallo (ámbar).
// ---------------------------------------------------------------------------------------

export type EstadoLineaApartado = "sobra" | "pasado" | "pendiente";

export type LineaApartadoHome = {
  id: string;
  nombre: string;
  tipo: TipoApartado;
  objetivo: number;
  llevado: number;
  // Positivo: sobra. Negativo: falta (pasado en gasto, pendiente en las metas).
  diferencia: number;
  estado: EstadoLineaApartado;
};

export type ResumenHome = {
  lineas: LineaApartadoHome[];
  // Lo que se puede gastar hasta la nómina (nunca negativo), y de dónde sale.
  puedesGastar: number;
  libre: number; // lo que sobra en los apartados de gasto que no son lo necesario
  margen: number; // lo que queda tras pagar lo pendiente y cumplir ahorro e inversión
  ingresos: number;
};

const esNecesario = (nombre: string) =>
  nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .includes("necesari");

// `hastaHoy`: lo real del periodo hasta hoy. `cierre`: lo real más lo pendiente de pagar y
// aportar (previstos de gasto e inversión), SIN los ingresos que aún no han entrado.
export function resumenApartadosHome(
  apartados: (Apartado & { id: string })[],
  hastaHoy: RepartoApartados,
  cierre: RepartoApartados
): ResumenHome {
  const ingresos = hastaHoy.ingresos;
  const objetivo = (a: Apartado) => r2((Number(a.porcentaje) / 100) * Math.max(ingresos, 0));

  const lineas = apartados.map((a): LineaApartadoHome => {
    const obj = objetivo(a);
    const llevado = r2(a.tipo === "ahorro" ? hastaHoy.ahorro : (hastaHoy.porApartado[a.id] ?? 0));
    if (a.tipo === "gasto") {
      const diferencia = r2(obj - llevado);
      return { id: a.id, nombre: a.nombre, tipo: a.tipo, objetivo: obj, llevado, diferencia, estado: diferencia >= 0 ? "sobra" : "pasado" };
    }
    const diferencia = r2(llevado - obj);
    return { id: a.id, nombre: a.nombre, tipo: a.tipo, objetivo: obj, llevado, diferencia, estado: diferencia >= 0 ? "sobra" : "pendiente" };
  });

  // Libre: lo que queda en los apartados de gasto discrecional (todos los de gasto menos lo
  // necesario, que aunque le sobre tope no se puede gastar: faltan recibos por llegar),
  // contando ya lo pendiente de pagar en ellos.
  const libre = r2(
    apartados
      .filter((a) => a.tipo === "gasto" && !esNecesario(a.nombre))
      .reduce((s, a) => s + objetivo(a) - (cierre.porApartado[a.id] ?? 0), 0)
  );
  // Margen: lo que quedará al cierre con lo ya entrado, después de pagar lo pendiente,
  // apartar el objetivo de ahorro y completar lo que falte de inversión y metas.
  const faltaAportar = apartados
    .filter((a) => a.tipo === "inversion" || a.tipo === "metas")
    .reduce((s, a) => s + Math.max(0, objetivo(a) - (cierre.porApartado[a.id] ?? 0)), 0);
  const objetivoAhorro = apartados.filter((a) => a.tipo === "ahorro").reduce((s, a) => s + objetivo(a), 0);
  const margen = r2(cierre.ahorro - objetivoAhorro - faltaAportar);

  return { lineas, puedesGastar: r2(Math.max(0, Math.min(libre, margen))), libre, margen, ingresos: r2(ingresos) };
}
