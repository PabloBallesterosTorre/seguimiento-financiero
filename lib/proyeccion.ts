// Cálculo base de la previsión (glosario v2, mejoras 3 y 4).
//
// Responde a la pregunta de Pablo: "cuánto tengo y cuánto voy a tener". Para cada mes de
// los próximos 30 años calcula, por separado, la liquidez (dinero disponible en cuentas),
// la inversión, los activos y la deuda, y de ahí el patrimonio con y sin deuda, en tres
// vistas: personal, conjunta y total (la suma de las dos).
//
// Es una función pura: recibe los datos ya leídos y no toca la base de datos. Las pantallas
// que lo muestran (tabla por años y meses, gráfica) son de la fase final; aquí solo se deja
// el cálculo mensual, y la ficha de la cuenta enseña los 12 primeros meses de intereses.
//
// Reglas de Pablo que aplica:
// - Ingresos y gastos por categoría, con el histórico real ya clasificado (los traspasos y
//   las aportaciones o rescates de inversión no cuentan):
//   · si la categoría tiene 4 movimientos o menos en el año natural, se repiten LITERALES
//     (mismo mes, mismo importe, misma cuenta) cada año;
//   · si tiene más, se usa la MEDIA de los últimos 12 meses, sin inflación ni subidas. Con
//     fecha de inicio de la media (Pablo: la nómina del 28-08-2026), solo con los meses
//     completos de nómina a nómina desde ella, hasta 12 (lib/ventanaMedia).
// - "No se repite": en la categoría o en el movimiento; manda el movimiento.
// - Importe fijado en la categoría (el bonus): ese importe, en ese mes y esa cuenta, en vez
//   del histórico.
// - Cuotas de deuda e intereses de cuentas remuneradas: calendarios propios, no medias. Sus
//   movimientos se quitan del recuento y de la media para no contarlos dos veces.
// - Inversiones: crecen con su rentabilidad esperada y sus aportaciones recurrentes, que
//   salen de la cuenta pero no son gasto.
// - Activos: se quedan en su valor actual.
// - Apuntes futuros: entran en su mes, en su cuenta.
// - Intereses de cuenta remunerada: mes a mes, sobre el saldo previsto de la cuenta (con
//   los movimientos previstos de ese mes y los intereses ya abonados: interés compuesto),
//   abonados con la periodicidad de la cuenta.

export type Ambito = "personal" | "conjunto";
export type Vista = "personal" | "conjunto" | "total";

export type CuentaProyeccion = {
  id: string;
  nombre: string;
  ambito: Ambito;
  saldo: number;
  abierta: boolean;
  esRemunerada: boolean;
  // Tipo de interés anual nominal (TIN) en %, como se guarda en la ficha.
  tipoInteres: number | null;
  periodicidadPagoInteres: string | null;
};

export type Repeticion = "categoria" | "no_se_repite" | "se_repite";

export type MovimientoHistorico = {
  fecha: string; // YYYY-MM-DD
  importe: number; // con signo
  tipo: string; // solo cuentan "ingreso" y "gasto"
  cuentaId: string;
  // La categoría más concreta: la subcategoría si la tiene, si no la categoría.
  categoriaId: string | null;
  repeticion: Repeticion;
};

export type ImporteFijo = { importe: number; tipo: "ingreso" | "gasto"; mes: number; cuentaId: string };

export type CategoriaProyeccion = {
  id: string;
  nombre: string;
  padreId: string | null;
  noSeRepite: boolean;
  importeFijo: ImporteFijo | null;
};

export type DeudaProyeccion = {
  id: string;
  nombre: string;
  ambito: Ambito;
  cuentaId: string | null;
  capitalPendiente: number;
  cuota: number;
  tipoInteres: number; // % anual
  periodicidad: string; // solo "mensual" se calcula
  valorResidual: number;
  categoriaId: string | null;
};

export type AportacionRecurrente = { importe: number; periodicidad: string; cuentaId: string | null };

export type InversionProyeccion = {
  id: string;
  nombre: string;
  ambito: Ambito | null;
  cuentaId: string | null;
  valor: number;
  rentabilidadAnual: number | null; // % anual
  aportacion: AportacionRecurrente | null;
};

export type ActivoProyeccion = { id: string; nombre: string; ambito: Ambito; valor: number; cuentaId: string | null };

export type ApunteFuturo = { fecha: string; importe: number; cuentaId: string | null; descripcion: string };

export type DatosProyeccion = {
  hoy: string; // YYYY-MM-DD
  meses?: number; // por defecto 360 (30 años)
  cuentas: CuentaProyeccion[];
  movimientos: MovimientoHistorico[];
  categorias: CategoriaProyeccion[];
  // Categorías en las que caen los intereses que se cobran. En una cuenta remunerada sus
  // movimientos se sustituyen por la estimación mes a mes.
  categoriasIntereses?: string[];
  deudas: DeudaProyeccion[];
  inversiones: InversionProyeccion[];
  activos: ActivoProyeccion[];
  apuntes: ApunteFuturo[];
  // Meses completos de nómina a nómina con los que se hace la media (lib/ventanaMedia). Sin
  // ella, la media de siempre: los 12 meses anteriores a hoy.
  ventanaMedia?: { desde: string; hasta: string; meses: number } | null;
};

export type Cifras = {
  liquidez: number;
  inversion: number;
  activos: number;
  deuda: number;
  patrimonioConDeuda: number;
  patrimonioSinDeuda: number;
  ingresos: number;
  gastos: number; // en positivo
  aportaciones: number; // en positivo
};

export type MesProyectado = { mes: string; vistas: Record<Vista, Cifras> };

export type InteresMes = { mes: string; saldo: number; devengado: number; abonado: number };

export type ModoCategoria = "literal" | "media" | "fijo" | "calendario" | "no_se_repite";
export type DecisionCategoria = { categoriaId: string; modo: ModoCategoria; movimientosAnio: number };

export type ResultadoProyeccion = {
  meses: MesProyectado[];
  interesesPorCuenta: Record<string, InteresMes[]>;
  // Saldo previsto de cada cuenta al final de cada mes (mejora 5: fondo de las metas).
  saldosPorCuenta: Record<string, Float64Array>;
  categorias: DecisionCategoria[];
  avisos: string[];
};

export const MESES_PROYECCION = 360;
// Hasta este número de movimientos en el año natural, una categoría se repite literal.
export const UMBRAL_LITERAL = 4;

const r2 = (n: number) => Math.round(n * 100) / 100;

function mesDe(fecha: string): { y: number; m: number } {
  return { y: Number(fecha.slice(0, 4)), m: Number(fecha.slice(5, 7)) };
}

function claveMes(y: number, m: number): string {
  return `${y}-${String(m).padStart(2, "0")}`;
}

// Mes calendario (1-12) e índice anual del mes i de la proyección (0 = mes siguiente a hoy).
function mesProyectado(hoy: string, i: number): { y: number; m: number } {
  const { y, m } = mesDe(hoy);
  const total = y * 12 + (m - 1) + 1 + i;
  return { y: Math.floor(total / 12), m: (total % 12) + 1 };
}

// Índice en la proyección de una fecha futura. Lo que cae en lo que queda del mes en curso
// se lleva al primer mes proyectado.
function indiceDeFecha(hoy: string, fecha: string): number {
  const a = mesDe(hoy);
  const b = mesDe(fecha);
  return Math.max(0, b.y * 12 + b.m - (a.y * 12 + a.m) - 1);
}

export function mesesEntre(desde: string, hasta: string): number {
  const a = mesDe(desde);
  const b = mesDe(hasta);
  return b.y * 12 + b.m - (a.y * 12 + a.m);
}

// Fecha de hace 12 meses: la ventana de la media son los 12 meses anteriores a hoy.
export function haceUnAnio(hoy: string): string {
  return `${Number(hoy.slice(0, 4)) - 1}${hoy.slice(4)}`;
}

// Meses entre abonos de intereses. Diaria y semanal se abonan, como poco, cada mes.
function mesesEntreAbonos(periodicidad: string | null): number {
  switch (periodicidad) {
    case "trimestral":
      return 3;
    case "anual":
      return 12;
    default:
      return 1;
  }
}

// Cada cuántos meses cae una aportación recurrente, y cuánto es al mes en las semanales.
function calendarioAportacion(periodicidad: string): { cada: number; factor: number } {
  switch (periodicidad) {
    case "semanal":
      return { cada: 1, factor: 52 / 12 };
    case "bimensual":
      return { cada: 2, factor: 1 };
    case "trimestral":
      return { cada: 3, factor: 1 };
    case "semestral":
      return { cada: 6, factor: 1 };
    case "anual":
      return { cada: 12, factor: 1 };
    default:
      return { cada: 1, factor: 1 };
  }
}

function cifrasVacias(): Cifras {
  return {
    liquidez: 0,
    inversion: 0,
    activos: 0,
    deuda: 0,
    patrimonioConDeuda: 0,
    patrimonioSinDeuda: 0,
    ingresos: 0,
    gastos: 0,
    aportaciones: 0,
  };
}

// ¿Este movimiento se proyecta hacia el futuro? El movimiento manda sobre su categoría, y la
// categoría hereda la marca de su categoría padre.
export function seRepite(
  repeticion: Repeticion,
  categoria: Pick<CategoriaProyeccion, "noSeRepite" | "padreId"> | undefined,
  categorias: Map<string, Pick<CategoriaProyeccion, "noSeRepite" | "padreId">>
): boolean {
  if (repeticion === "se_repite") return true;
  if (repeticion === "no_se_repite") return false;
  if (!categoria) return true;
  if (categoria.noSeRepite) return false;
  const padre = categoria.padreId ? categorias.get(categoria.padreId) : undefined;
  return !(padre?.noSeRepite ?? false);
}

export function proyectar(datos: DatosProyeccion): ResultadoProyeccion {
  const n = datos.meses ?? MESES_PROYECCION;
  const { hoy } = datos;
  const avisos: string[] = [];
  const anioActual = Number(hoy.slice(0, 4));
  const inicioVentana = haceUnAnio(hoy);

  const cuentas = new Map(datos.cuentas.map((c) => [c.id, c]));
  const abierta = (id: string | null) => (id ? cuentas.get(id)?.abierta ?? false : false);
  const categorias = new Map(datos.categorias.map((c) => [c.id, c]));

  // Flujos previstos por cuenta y mes, separados por clase para poder dar luego los
  // ingresos, los gastos y las aportaciones de cada vista.
  const flujos = new Map<string, Float64Array>();
  const ingresos = new Map<string, Float64Array>();
  const gastos = new Map<string, Float64Array>();
  const aportaciones = new Map<string, Float64Array>();
  for (const c of datos.cuentas) {
    flujos.set(c.id, new Float64Array(n));
    ingresos.set(c.id, new Float64Array(n));
    gastos.set(c.id, new Float64Array(n));
    aportaciones.set(c.id, new Float64Array(n));
  }
  const sumar = (cuentaId: string, i: number, importe: number, clase: "flujo" | "aportacion" = "flujo") => {
    if (i < 0 || i >= n) return;
    flujos.get(cuentaId)![i] += importe;
    if (clase === "aportacion") aportaciones.get(cuentaId)![i] += -importe;
    else if (importe >= 0) ingresos.get(cuentaId)![i] += importe;
    else gastos.get(cuentaId)![i] += -importe;
  };

  // ---------------------------------------------------------------------------------
  // 1. Ingresos y gastos por categoría
  // ---------------------------------------------------------------------------------
  const categoriasDeuda = new Set(datos.deudas.map((d) => d.categoriaId).filter((x): x is string => Boolean(x)));
  const categoriasIntereses = new Set(datos.categoriasIntereses ?? []);
  const cuentasConEstimacion = new Set(
    datos.cuentas.filter((c) => c.abierta && c.esRemunerada && c.tipoInteres !== null).map((c) => c.id)
  );

  let sinCategoria = 0;
  let enCuentaCerrada = 0;
  const base = new Map<string, MovimientoHistorico[]>();
  const decisiones: DecisionCategoria[] = [];
  const decididas = new Set<string>();

  for (const mov of datos.movimientos) {
    if (mov.tipo !== "ingreso" && mov.tipo !== "gasto") continue;
    if (mov.fecha > hoy) continue;
    if (!mov.categoriaId) {
      if (mov.fecha >= inicioVentana) sinCategoria++;
      continue;
    }
    const cat = categorias.get(mov.categoriaId);
    // Calendarios propios: cuotas de deuda e intereses estimados. No pasan por la media.
    if (categoriasDeuda.has(mov.categoriaId) || (cat?.padreId && categoriasDeuda.has(cat.padreId))) {
      if (!decididas.has(mov.categoriaId)) {
        decididas.add(mov.categoriaId);
        decisiones.push({ categoriaId: mov.categoriaId, modo: "calendario", movimientosAnio: 0 });
      }
      continue;
    }
    if (categoriasIntereses.has(mov.categoriaId) && cuentasConEstimacion.has(mov.cuentaId)) continue;
    // El importe fijado sustituye al histórico de la categoría.
    if (cat?.importeFijo) continue;
    if (!seRepite(mov.repeticion, cat, categorias)) continue;
    // Una cuenta cerrada no admite movimientos: lo que pasó en ella no se repite en ella.
    if (!abierta(mov.cuentaId)) {
      if (mov.fecha >= inicioVentana) enCuentaCerrada++;
      continue;
    }
    if (!base.has(mov.categoriaId)) base.set(mov.categoriaId, []);
    base.get(mov.categoriaId)!.push(mov);
  }

  for (const [categoriaId, movs] of base) {
    // Recuento sobre el año natural. Se toma el mayor entre este año y el anterior para que
    // en enero, con el año recién empezado, una partida mensual no parezca puntual.
    const enAnio = (y: number) => movs.filter((m) => Number(m.fecha.slice(0, 4)) === y).length;
    const movimientosAnio = Math.max(enAnio(anioActual), enAnio(anioActual - 1));
    const ventana = movs.filter((m) => m.fecha > inicioVentana);

    if (movimientosAnio <= UMBRAL_LITERAL) {
      decisiones.push({ categoriaId, modo: "literal", movimientosAnio });
      // Literal: cada movimiento de los últimos 12 meses vuelve en su mismo mes de cada año.
      for (const mov of ventana) {
        const mesMov = mesDe(mov.fecha).m;
        for (let i = 0; i < n; i++) {
          if (mesProyectado(hoy, i).m === mesMov) sumar(mov.cuentaId, i, mov.importe);
        }
      }
    } else {
      decisiones.push({ categoriaId, modo: "media", movimientosAnio });
      // Media de los últimos 12 meses. Una categoría con menos historia se divide por los
      // meses que lleva existiendo, no por 12, para no quedarse corta. Con ventana de la
      // media, los meses completos desde la fecha de inicio: se divide por esos meses, y
      // con saldos netos (un mes con devolución resta).
      const vm = datos.ventanaMedia;
      const primera = movs.reduce((min, m) => (m.fecha < min ? m.fecha : min), movs[0].fecha);
      const divisor = vm ? vm.meses : Math.min(12, Math.max(1, mesesEntre(primera, hoy) + 1));
      const enMedia = vm ? movs.filter((m) => m.fecha >= vm.desde && m.fecha <= vm.hasta) : ventana;
      const porCuenta = new Map<string, number>();
      for (const mov of enMedia) porCuenta.set(mov.cuentaId, (porCuenta.get(mov.cuentaId) ?? 0) + mov.importe);
      for (const [cuentaId, total] of porCuenta) {
        const mensual = total / divisor;
        for (let i = 0; i < n; i++) sumar(cuentaId, i, mensual);
      }
    }
  }

  // Categorías marcadas enteras como "no se repite".
  for (const cat of datos.categorias) {
    if (cat.noSeRepite && !cat.importeFijo) decisiones.push({ categoriaId: cat.id, modo: "no_se_repite", movimientosAnio: 0 });
  }

  // Importe fijado en la categoría (el bonus).
  for (const cat of datos.categorias) {
    if (!cat.importeFijo) continue;
    const f = cat.importeFijo;
    decisiones.push({ categoriaId: cat.id, modo: "fijo", movimientosAnio: 0 });
    if (!abierta(f.cuentaId)) {
      avisos.push(`El importe fijado en «${cat.nombre}» va a una cuenta cerrada o que no existe: no se incluye.`);
      continue;
    }
    const importe = f.tipo === "gasto" ? -Math.abs(f.importe) : Math.abs(f.importe);
    for (let i = 0; i < n; i++) if (mesProyectado(hoy, i).m === f.mes) sumar(f.cuentaId, i, importe);
  }

  if (sinCategoria > 0) {
    avisos.push(
      `${sinCategoria} ingresos o gastos de los últimos 12 meses están sin categoría y no entran en la previsión hasta que se categoricen.`
    );
  }
  if (enCuentaCerrada > 0) {
    avisos.push(`${enCuentaCerrada} movimientos de los últimos 12 meses son de cuentas cerradas y no se proyectan.`);
  }

  // ---------------------------------------------------------------------------------
  // 2. Apuntes futuros
  // ---------------------------------------------------------------------------------
  for (const a of datos.apuntes) {
    if (a.fecha < hoy) continue;
    if (!a.cuentaId || !abierta(a.cuentaId)) {
      avisos.push(`El apunte «${a.descripcion}» no tiene una cuenta abierta: no se incluye.`);
      continue;
    }
    sumar(a.cuentaId, indiceDeFecha(hoy, a.fecha), a.importe);
  }

  // ---------------------------------------------------------------------------------
  // 3. Deudas: cuotas según su plan (sistema francés) y capital pendiente
  // ---------------------------------------------------------------------------------
  const deudaPorMes = datos.deudas.map((d) => {
    const capital = new Float64Array(n);
    let cp = d.capitalPendiente;
    const residual = d.valorResidual ?? 0;
    const tasa = (d.tipoInteres ?? 0) / 100 / 12;
    const pagaDesde = d.cuentaId && abierta(d.cuentaId) ? d.cuentaId : null;
    if (d.periodicidad !== "mensual") {
      avisos.push(`La deuda «${d.nombre}» no es de cuota mensual: su capital se mantiene sin amortizar en la previsión.`);
    }
    if (!pagaDesde && cp > 0) avisos.push(`La deuda «${d.nombre}» no tiene una cuenta de pago abierta: sus cuotas no salen de ninguna cuenta.`);
    let avisada = false;
    for (let i = 0; i < n; i++) {
      if (cp > 0.005 && d.periodicidad === "mensual") {
        const interes = cp * tasa;
        let pago = 0;
        if (cp > residual + 0.005) {
          let principal = d.cuota - interes;
          if (principal <= 0) {
            if (!avisada) avisos.push(`La cuota de «${d.nombre}» no cubre los intereses: su capital no baja en la previsión.`);
            avisada = true;
            principal = 0;
          }
          principal = Math.min(principal, cp - residual);
          pago = interes + principal;
          cp -= principal;
        }
        // Al llegar al valor residual se paga de una vez (pago final) y la deuda termina.
        if (residual > 0 && cp <= residual + 0.005) {
          pago += cp;
          cp = 0;
        }
        if (pagaDesde && pago > 0) sumar(pagaDesde, i, -pago);
      }
      capital[i] = Math.max(cp, 0);
    }
    return { deuda: d, capital };
  });

  // ---------------------------------------------------------------------------------
  // 4. Inversiones: rentabilidad esperada y aportaciones recurrentes
  // ---------------------------------------------------------------------------------
  const ambitoDeCuenta = (id: string | null): Ambito | null => (id ? cuentas.get(id)?.ambito ?? null : null);
  const inversionPorMes = datos.inversiones.map((inv) => {
    const valor = new Float64Array(n);
    let v = inv.valor;
    const rMensual = inv.rentabilidadAnual === null ? 0 : Math.pow(1 + inv.rentabilidadAnual / 100, 1 / 12) - 1;
    if (inv.rentabilidadAnual === null && (inv.valor > 0 || inv.aportacion)) {
      avisos.push(`«${inv.nombre}» no tiene rentabilidad esperada: se mantiene en su valor actual más lo que se aporte.`);
    }
    const ap = inv.aportacion;
    const cal = ap ? calendarioAportacion(ap.periodicidad) : null;
    const origenAbierto = ap?.cuentaId && abierta(ap.cuentaId) ? ap.cuentaId : null;
    if (ap && !origenAbierto) avisos.push(`La aportación recurrente de «${inv.nombre}» no sale de una cuenta abierta: no se incluye.`);
    for (let i = 0; i < n; i++) {
      v = v * (1 + rMensual);
      if (ap && cal && origenAbierto && (i + 1) % cal.cada === 0) {
        const importe = Math.abs(ap.importe) * cal.factor;
        v += importe;
        sumar(origenAbierto, i, -importe, "aportacion");
      }
      valor[i] = v;
    }
    let ambito = inv.ambito;
    if (!ambito) {
      ambito = ambitoDeCuenta(inv.cuentaId) ?? "personal";
      if (inv.valor > 0 || ap) {
        avisos.push(`«${inv.nombre}» no tiene elegida la propiedad (personal o conjunta): se cuenta como ${ambito === "conjunto" ? "conjunta" : "personal"} hasta que la elijas.`);
      }
    }
    return { ambito, valor };
  });

  // ---------------------------------------------------------------------------------
  // 5. Saldos de las cuentas, con la estimación de intereses (interés compuesto)
  // ---------------------------------------------------------------------------------
  const saldoPorMes = new Map<string, Float64Array>();
  const interesesPorCuenta: Record<string, InteresMes[]> = {};
  const abonadoPorMes = new Map<string, Float64Array>();
  for (const c of datos.cuentas) {
    const saldo = new Float64Array(n);
    const abonos = new Float64Array(n);
    const f = flujos.get(c.id)!;
    let s = c.saldo;
    let pendiente = 0;
    const estima = cuentasConEstimacion.has(c.id);
    const tasa = estima ? (c.tipoInteres as number) / 100 / 12 : 0;
    const cada = mesesEntreAbonos(c.periodicidadPagoInteres);
    const intereses: InteresMes[] = [];
    for (let i = 0; i < n; i++) {
      // Saldo previsto del mes: el del mes anterior (con sus intereses ya abonados) más lo
      // que la previsión espera en la cuenta este mes. Cada mes usa solo lo ya calculado.
      s += f[i];
      if (estima) {
        const devengado = Math.max(s, 0) * tasa;
        pendiente += devengado;
        let abonado = 0;
        if (mesProyectado(hoy, i).m % cada === 0) {
          abonado = pendiente;
          pendiente = 0;
          s += abonado;
          abonos[i] = abonado;
        }
        intereses.push({
          mes: claveMes(mesProyectado(hoy, i).y, mesProyectado(hoy, i).m),
          saldo: r2(s),
          devengado: r2(devengado),
          abonado: r2(abonado),
        });
      }
      saldo[i] = s;
    }
    if (estima) interesesPorCuenta[c.id] = intereses;
    else if (c.abierta && c.esRemunerada) {
      avisos.push(`La cuenta remunerada «${c.nombre}» no tiene tipo de interés: no se estiman sus intereses.`);
    }
    saldoPorMes.set(c.id, saldo);
    abonadoPorMes.set(c.id, abonos);
  }

  // ---------------------------------------------------------------------------------
  // 6. Agregar por vista
  // ---------------------------------------------------------------------------------
  const meses: MesProyectado[] = [];
  for (let i = 0; i < n; i++) {
    const { y, m } = mesProyectado(hoy, i);
    const vistas: Record<Vista, Cifras> = { personal: cifrasVacias(), conjunto: cifrasVacias(), total: cifrasVacias() };
    const en = (a: Ambito) => vistas[a];
    for (const c of datos.cuentas) {
      const v = en(c.ambito);
      v.liquidez += saldoPorMes.get(c.id)![i];
      v.ingresos += ingresos.get(c.id)![i] + abonadoPorMes.get(c.id)![i];
      v.gastos += gastos.get(c.id)![i];
      v.aportaciones += aportaciones.get(c.id)![i];
    }
    for (const inv of inversionPorMes) en(inv.ambito).inversion += inv.valor[i];
    for (const a of datos.activos) en(a.ambito).activos += a.valor;
    for (const d of deudaPorMes) en(d.deuda.ambito).deuda += d.capital[i];

    for (const clave of ["personal", "conjunto"] as const) {
      const v = vistas[clave];
      for (const k of Object.keys(v) as (keyof Cifras)[]) vistas.total[k] += v[k];
    }
    for (const v of Object.values(vistas)) {
      v.patrimonioSinDeuda = v.liquidez + v.inversion + v.activos;
      v.patrimonioConDeuda = v.patrimonioSinDeuda - v.deuda;
      for (const k of Object.keys(v) as (keyof Cifras)[]) v[k] = r2(v[k]);
    }
    meses.push({ mes: claveMes(y, m), vistas });
  }

  return {
    meses,
    interesesPorCuenta,
    saldosPorCuenta: Object.fromEntries(saldoPorMes),
    categorias: decisiones,
    avisos: [...new Set(avisos)],
  };
}
