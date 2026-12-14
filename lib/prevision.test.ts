import { describe, expect, it } from "vitest";
import {
  generarMeses,
  generarMesesHaciaAtras,
  ocurrenciasPendientesEnMes,
  contarConciliacionesPorMes,
  categoriaEfectivaId,
  construirDiagnosticoPrevision,
  construirPeriodosConciliados,
  importeEfectivoPrevisto,
  importeEstimado,
  mapaCategoriaPorPrevistoMasReciente,
  ocurrenciasEnMes,
  previstoAplicaEnMes,
  previstoYaMaterializadoEnMes,
  previstosCoincidentes,
  categoriaCoincideConPrevisto,
  type CategoriaInfo,
  type MovimientoPrevisto,
} from "./prevision";
import { mesDe } from "./mesFinanciero";

function previsto(overrides: Partial<MovimientoPrevisto> = {}): MovimientoPrevisto {
  return {
    id: "p1",
    descripcion: "Test",
    categoria_id: null,
    cuenta_id: null,
    tipo: "gasto",
    importe_estimado: 100,
    importe_min: null,
    importe_max: null,
    tipo_recurrencia: "recurrente",
    periodicidad: "mensual",
    fecha: null,
    fecha_inicio: "2026-01-01",
    fecha_fin: null,
    estado: "activo",
    origen_calculo: "fijo",
    ...overrides,
  };
}

describe("importeEstimado", () => {
  it("usa el importe fijo si no hay rango", () => {
    expect(importeEstimado({ importe_estimado: 50, importe_min: null, importe_max: null })).toBe(50);
  });

  it("usa el punto medio del rango si hay min y max", () => {
    expect(importeEstimado({ importe_estimado: 0, importe_min: 30, importe_max: 70 })).toBe(50);
  });
});

describe("importeEfectivoPrevisto", () => {
  it("un previsto fijo usa siempre su importe guardado, aunque haya una media disponible", () => {
    const p = previsto({ origen_calculo: "fijo", categoria_id: "ocio", tipo: "gasto", importe_estimado: 40 });
    const medias = new Map([["gasto:ocio", 999]]);
    expect(importeEfectivoPrevisto(p, medias)).toBe(40);
  });

  it("un previsto de nivel 2 usa la media recalculada en vez del importe congelado", () => {
    const p = previsto({ origen_calculo: "media_categoria", categoria_id: "ocio", tipo: "gasto", importe_estimado: 40 });
    const medias = new Map([["gasto:ocio", 65]]);
    expect(importeEfectivoPrevisto(p, medias)).toBe(65);
  });

  it("un previsto de nivel 2 sin media disponible cae al importe guardado como respaldo", () => {
    const p = previsto({ origen_calculo: "media_categoria", categoria_id: "ocio", tipo: "gasto", importe_estimado: 40 });
    expect(importeEfectivoPrevisto(p, new Map())).toBe(40);
  });
});

describe("previstoAplicaEnMes", () => {
  it("no aplica si está pausado", () => {
    expect(previstoAplicaEnMes(previsto({ estado: "pausado" }), 2026, 3)).toBe(false);
  });

  it("única vez: aplica solo en el mes exacto de su fecha", () => {
    const p = previsto({ tipo_recurrencia: "unica_vez", fecha: "2026-06-15" });
    expect(previstoAplicaEnMes(p, 2026, 6)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 7)).toBe(false);
  });

  it("recurrente mensual: aplica todos los meses desde fecha_inicio", () => {
    const p = previsto({ periodicidad: "mensual", fecha_inicio: "2026-03-01" });
    expect(previstoAplicaEnMes(p, 2026, 2)).toBe(false);
    expect(previstoAplicaEnMes(p, 2026, 3)).toBe(true);
    expect(previstoAplicaEnMes(p, 2027, 1)).toBe(true);
  });

  it("recurrente mensual: deja de aplicar después de fecha_fin", () => {
    const p = previsto({ periodicidad: "mensual", fecha_inicio: "2026-01-01", fecha_fin: "2026-06-30" });
    expect(previstoAplicaEnMes(p, 2026, 6)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 7)).toBe(false);
  });

  it("recurrente anual: solo aplica en el mes de fecha_inicio, cada año", () => {
    const p = previsto({ periodicidad: "anual", fecha_inicio: "2026-06-10" });
    expect(previstoAplicaEnMes(p, 2026, 6)).toBe(true);
    expect(previstoAplicaEnMes(p, 2027, 6)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 7)).toBe(false);
  });

  it("recurrente bimensual: aplica cada 2 meses desde fecha_inicio", () => {
    const p = previsto({ periodicidad: "bimensual", fecha_inicio: "2026-01-01" });
    expect(previstoAplicaEnMes(p, 2026, 1)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 2)).toBe(false);
    expect(previstoAplicaEnMes(p, 2026, 3)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 4)).toBe(false);
  });

  it("recurrente trimestral: aplica cada 3 meses desde fecha_inicio", () => {
    const p = previsto({ periodicidad: "trimestral", fecha_inicio: "2026-02-01" });
    expect(previstoAplicaEnMes(p, 2026, 2)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 4)).toBe(false);
    expect(previstoAplicaEnMes(p, 2026, 5)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 8)).toBe(true);
  });

  it("recurrente semestral: aplica cada 6 meses desde fecha_inicio", () => {
    const p = previsto({ periodicidad: "semestral", fecha_inicio: "2026-03-01" });
    expect(previstoAplicaEnMes(p, 2026, 3)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 9)).toBe(true);
    expect(previstoAplicaEnMes(p, 2027, 3)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 6)).toBe(false);
  });

  it("recurrente semanal: aplica en cualquier mes con al menos una ocurrencia, no antes de fecha_inicio", () => {
    const p = previsto({ periodicidad: "semanal", fecha_inicio: "2026-01-05" });
    expect(previstoAplicaEnMes(p, 2025, 12)).toBe(false);
    expect(previstoAplicaEnMes(p, 2026, 1)).toBe(true);
    expect(previstoAplicaEnMes(p, 2026, 2)).toBe(true);
  });
});

describe("ocurrenciasEnMes", () => {
  it("para periodicidades que no son semanal, da 1 si aplica y 0 si no", () => {
    const p = previsto({ periodicidad: "mensual", fecha_inicio: "2026-01-01" });
    expect(ocurrenciasEnMes(p, 2026, 3)).toBe(1);
    expect(ocurrenciasEnMes(p, 2025, 12)).toBe(0);
  });

  it("semanal cuenta las ocurrencias reales dentro del mes (4 o 5 según el mes)", () => {
    const p = previsto({ periodicidad: "semanal", fecha_inicio: "2026-01-05" });
    expect(ocurrenciasEnMes(p, 2026, 1)).toBe(4);
    expect(ocurrenciasEnMes(p, 2026, 2)).toBe(4);
  });

  it("semanal no cuenta ocurrencias posteriores a fecha_fin", () => {
    const p = previsto({ periodicidad: "semanal", fecha_inicio: "2026-01-05", fecha_fin: "2026-01-20" });
    expect(ocurrenciasEnMes(p, 2026, 1)).toBe(3);
    expect(ocurrenciasEnMes(p, 2026, 2)).toBe(0);
  });

  it("semanal da 0 en un mes anterior a fecha_inicio", () => {
    const p = previsto({ periodicidad: "semanal", fecha_inicio: "2026-01-05" });
    expect(ocurrenciasEnMes(p, 2025, 12)).toBe(0);
  });

  it("con el mes financiero, semanal cuenta las semanas del periodo y no las del mes natural", () => {
    // Miércoles desde el 07-01-2026. Diciembre natural tiene 5 (2, 9, 16, 23 y 30); el
    // periodo del 26-11 al 24-12 tiene 4 (2, 9, 16 y 23): el 30-12 es del periodo siguiente.
    const p = previsto({ periodicidad: "semanal", fecha_inicio: "2026-01-07" });
    const rangoDe = (year: number, month: number) =>
      year === 2026 && month === 12
        ? { desde: "2026-11-26", hasta: "2026-12-24" }
        : { desde: "2026-12-25", hasta: "2027-01-25" };
    expect(ocurrenciasEnMes(p, 2026, 12)).toBe(5);
    expect(ocurrenciasEnMes(p, 2026, 12, rangoDe)).toBe(4);
    expect(ocurrenciasEnMes(p, 2027, 1, rangoDe)).toBe(4); // 30-12, 6, 13 y 20-01
    expect(ocurrenciasPendientesEnMes(p, 2026, 12, { rangoDe })).toBe(4);
  });

  it("con el mes financiero, un semanal que empieza a final de mes ya cuenta en el periodo siguiente", () => {
    const p = previsto({ periodicidad: "semanal", fecha_inicio: "2026-11-28" });
    const rangoDe = () => ({ desde: "2026-11-26", hasta: "2026-12-24" });
    expect(previstoAplicaEnMes(p, 2026, 12, rangoDe)).toBe(true);
    expect(ocurrenciasEnMes(p, 2026, 12, rangoDe)).toBe(4);
  });
});

describe("previstosCoincidentes (conciliación al importar)", () => {
  it("encuentra un previsto con mismo tipo, categoría, mes e importe parecido", () => {
    const p = previsto({ tipo: "gasto", categoria_id: "hipoteca", importe_estimado: 800, fecha_inicio: "2026-01-01" });
    const candidatos = previstosCoincidentes(
      { fecha: "2026-03-05", tipo: "gasto", categoria_id: "hipoteca", importe: -805 },
      [p]
    );
    expect(candidatos).toHaveLength(1);
  });

  it("no coincide si la categoría es distinta", () => {
    const p = previsto({ tipo: "gasto", categoria_id: "hipoteca", importe_estimado: 800, fecha_inicio: "2026-01-01" });
    const candidatos = previstosCoincidentes(
      { fecha: "2026-03-05", tipo: "gasto", categoria_id: "ocio", importe: -800 },
      [p]
    );
    expect(candidatos).toHaveLength(0);
  });

  it("no coincide si el importe se aleja demasiado del estimado", () => {
    const p = previsto({ tipo: "gasto", categoria_id: "ocio", importe_estimado: 100, fecha_inicio: "2026-01-01" });
    const candidatos = previstosCoincidentes(
      { fecha: "2026-03-05", tipo: "gasto", categoria_id: "ocio", importe: -400 },
      [p]
    );
    expect(candidatos).toHaveLength(0);
  });

  it("con importe en rango (min/max), coincide dentro del rango", () => {
    const p = previsto({
      tipo: "gasto",
      categoria_id: "ocio",
      importe_estimado: 0,
      importe_min: 50,
      importe_max: 150,
      fecha_inicio: "2026-01-01",
    });
    const candidatos = previstosCoincidentes(
      { fecha: "2026-03-05", tipo: "gasto", categoria_id: "ocio", importe: -140 },
      [p]
    );
    expect(candidatos).toHaveLength(1);
  });

  it("no coincide si el previsto no aplica ese mes (única vez de otro mes)", () => {
    const p = previsto({
      tipo: "gasto",
      categoria_id: "ocio",
      importe_estimado: 100,
      tipo_recurrencia: "unica_vez",
      fecha: "2026-06-15",
      fecha_inicio: null,
    });
    const candidatos = previstosCoincidentes(
      { fecha: "2026-03-05", tipo: "gasto", categoria_id: "ocio", importe: -100 },
      [p]
    );
    expect(candidatos).toHaveLength(0);
  });

  it("devuelve varios candidatos si más de un previsto coincide (ambigüedad, no elige uno)", () => {
    const p1 = previsto({ id: "p1", tipo: "gasto", categoria_id: "ocio", importe_estimado: 100, fecha_inicio: "2026-01-01" });
    const p2 = previsto({ id: "p2", tipo: "gasto", categoria_id: "ocio", importe_estimado: 110, fecha_inicio: "2026-01-01" });
    const candidatos = previstosCoincidentes(
      { fecha: "2026-03-05", tipo: "gasto", categoria_id: "ocio", importe: -105 },
      [p1, p2]
    );
    expect(candidatos.map((c) => c.id).sort()).toEqual(["p1", "p2"]);
  });

  it("sin categoría en el movimiento, no propone nada", () => {
    const p = previsto({ tipo: "gasto", categoria_id: "ocio", importe_estimado: 100, fecha_inicio: "2026-01-01" });
    const candidatos = previstosCoincidentes(
      { fecha: "2026-03-05", tipo: "gasto", categoria_id: null, importe: -100 },
      [p]
    );
    expect(candidatos).toHaveLength(0);
  });
});

describe("previstoYaMaterializadoEnMes (evita doble conteo en el mes en curso)", () => {
  it("no está materializado si no hay ninguna conciliación", () => {
    expect(previstoYaMaterializadoEnMes("p1", 2026, 8, new Set())).toBe(false);
  });

  it("está materializado si hay una conciliación para ese previsto y ese mismo mes", () => {
    const periodos = construirPeriodosConciliados([{ previsto_id: "p1", periodo: "2026-08-01" }]);
    expect(previstoYaMaterializadoEnMes("p1", 2026, 8, periodos)).toBe(true);
  });

  it("no está materializado para un mes distinto al de la conciliación", () => {
    const periodos = construirPeriodosConciliados([{ previsto_id: "p1", periodo: "2026-07-01" }]);
    expect(previstoYaMaterializadoEnMes("p1", 2026, 8, periodos)).toBe(false);
  });

  it("conciliar un mes no afecta a la conciliación de otro mes del mismo previsto", () => {
    const periodos = construirPeriodosConciliados([
      { previsto_id: "p1", periodo: "2026-07-01" },
      { previsto_id: "p1", periodo: "2026-08-01" },
    ]);
    expect(previstoYaMaterializadoEnMes("p1", 2026, 7, periodos)).toBe(true);
    expect(previstoYaMaterializadoEnMes("p1", 2026, 8, periodos)).toBe(true);
    expect(previstoYaMaterializadoEnMes("p1", 2026, 9, periodos)).toBe(false);
  });
});

describe("mapaCategoriaPorPrevistoMasReciente", () => {
  it("usa la categoría del movimiento real de la conciliación más reciente", () => {
    const conciliaciones = [
      { previsto_id: "p1", periodo: "2026-06-01", movimiento_real_id: "mov-viejo" },
      { previsto_id: "p1", periodo: "2026-08-01", movimiento_real_id: "mov-nuevo" },
    ];
    const categoriaPorMovimientoReal = new Map([
      ["mov-viejo", "cat-vieja"],
      ["mov-nuevo", "cat-nueva"],
    ]);
    const mapa = mapaCategoriaPorPrevistoMasReciente(conciliaciones, categoriaPorMovimientoReal);
    expect(mapa.get("p1")).toBe("cat-nueva");
  });
});

describe("categoriaEfectivaId (fix bug 'Sin Categoría' en previsiones)", () => {
  it("usa la categoría propia si no está conciliada con ningún movimiento real", () => {
    const p = previsto({ id: "p1", categoria_id: "cat-previsto" });
    expect(categoriaEfectivaId(p, new Map())).toBe("cat-previsto");
  });

  it("usa la categoría del movimiento real conciliado, no la de la previsión", () => {
    const p = previsto({ id: "p1", categoria_id: null });
    const mapa = new Map([["p1", "cat-del-movimiento-real"]]);
    expect(categoriaEfectivaId(p, mapa)).toBe("cat-del-movimiento-real");
  });

  it("la categoría del movimiento real prevalece incluso si la previsión también tenía una", () => {
    const p = previsto({ id: "p1", categoria_id: "cat-vieja-de-la-prevision" });
    const mapa = new Map([["p1", "cat-nueva-del-real"]]);
    expect(categoriaEfectivaId(p, mapa)).toBe("cat-nueva-del-real");
  });

  it("si el movimiento real vinculado no tiene categoría, cae a 'sin categoría' (null)", () => {
    const p = previsto({ id: "p1", categoria_id: "cat-vieja" });
    const mapa = new Map<string, string | null>([["p1", null]]);
    expect(categoriaEfectivaId(p, mapa)).toBeNull();
  });
});

describe("construirDiagnosticoPrevision", () => {
  const meses = [
    { year: 2026, month: 1 },
    { year: 2026, month: 2 },
  ];
  const categorias: CategoriaInfo[] = [
    { id: "ocio", nombre: "Ocio", categoria_padre_id: null },
    { id: "restaurantes", nombre: "Restaurantes", categoria_padre_id: "ocio" },
    { id: "cine", nombre: "Cine", categoria_padre_id: "ocio" },
    { id: "hipoteca", nombre: "Pago Hipoteca", categoria_padre_id: null },
  ];

  it("un previsto semanal multiplica el importe por las ocurrencias del mes", () => {
    const previstos = [
      previsto({ categoria_id: "hipoteca", importe_estimado: 50, periodicidad: "semanal", fecha_inicio: "2026-01-05" }),
    ];

    const filas = construirDiagnosticoPrevision(previstos, meses, categorias);
    const hipoteca = filas.find((f) => f.categoriaId === "hipoteca");

    expect(hipoteca?.importesPorMes[0]).toBeCloseTo(-200, 2); // 4 ocurrencias en enero
    expect(hipoteca?.importesPorMes[1]).toBeCloseTo(-200, 2); // 4 ocurrencias en febrero
  });

  it("agrega el importe de las subcategorías en la fila de su categoría padre", () => {
    const previstos = [
      previsto({ categoria_id: "restaurantes", importe_estimado: 100, fecha_inicio: "2026-01-01" }),
      previsto({ categoria_id: "cine", importe_estimado: 30, fecha_inicio: "2026-01-01" }),
    ];

    const filas = construirDiagnosticoPrevision(previstos, meses, categorias);
    const ocio = filas.find((f) => f.categoriaId === "ocio");

    expect(ocio?.importesPorMes[0]).toBeCloseTo(-130, 2);
    expect(ocio?.subfilas.map((s) => s.categoriaId).sort()).toEqual(["cine", "restaurantes"]);
  });

  it("un previsto de nivel 2 usa la media recalculada y marca la celda como media (mediaPorMes)", () => {
    const previstos = [
      previsto({ categoria_id: "ocio", tipo: "gasto", importe_estimado: 40, origen_calculo: "media_categoria", fecha_inicio: "2026-01-01" }),
    ];
    const mediaPorCategoria = new Map([["gasto:ocio", 75]]);

    const filas = construirDiagnosticoPrevision(previstos, meses, categorias, new Map(), mediaPorCategoria);
    const ocio = filas.find((f) => f.categoriaId === "ocio");

    expect(ocio?.importesPorMes[0]).toBeCloseTo(-75, 2);
    expect(ocio?.mediaPorMes[0]).toBe(true);
  });

  it("un previsto fijo no marca la celda como media", () => {
    const previstos = [previsto({ categoria_id: "hipoteca", importe_estimado: 600, fecha_inicio: "2026-01-01" })];
    const filas = construirDiagnosticoPrevision(previstos, meses, categorias);
    const hipoteca = filas.find((f) => f.categoriaId === "hipoteca");

    expect(hipoteca?.mediaPorMes[0]).toBe(false);
  });

  it("no mezcla categorías padre distintas entre sí", () => {
    const previstos = [
      previsto({ categoria_id: "restaurantes", importe_estimado: 100, fecha_inicio: "2026-01-01" }),
      previsto({ categoria_id: "hipoteca", importe_estimado: 600, fecha_inicio: "2026-01-01" }),
    ];

    const filas = construirDiagnosticoPrevision(previstos, meses, categorias);

    expect(filas.find((f) => f.categoriaId === "ocio")?.importesPorMes[0]).toBeCloseTo(-100, 2);
    expect(filas.find((f) => f.categoriaId === "hipoteca")?.importesPorMes[0]).toBeCloseTo(-600, 2);
  });

  it("deja la celda en 0 para un mes en el que la previsión no aplica (fuera de rango)", () => {
    const previstos = [
      previsto({
        categoria_id: "hipoteca",
        importe_estimado: 600,
        tipo_recurrencia: "unica_vez",
        fecha: "2026-01-15",
        fecha_inicio: null,
      }),
    ];

    const filas = construirDiagnosticoPrevision(previstos, meses, categorias);
    const hipoteca = filas.find((f) => f.categoriaId === "hipoteca");

    expect(hipoteca?.importesPorMes).toEqual([-600, 0]);
  });

  it("incluye una fila de intereses previstos como categoría propia", () => {
    const intereses = new Map([["2026-1", 12.5]]);
    const filas = construirDiagnosticoPrevision([], meses, categorias, intereses);

    const filaIntereses = filas.find((f) => f.nombre === "Intereses (cuentas remuneradas)");
    expect(filaIntereses?.importesPorMes).toEqual([12.5, 0]);
  });

  it("agrupa los previstos sin categoría en su propia fila", () => {
    const previstos = [previsto({ categoria_id: null, importe_estimado: 50, fecha_inicio: "2026-01-01" })];
    const filas = construirDiagnosticoPrevision(previstos, meses, categorias);

    const sinCategoria = filas.find((f) => f.nombre === "Sin categoría");
    expect(sinCategoria?.importesPorMes[0]).toBeCloseTo(-50, 2);
  });
});

// ---------------------------------------------------------------------------
// Tanda 12: el ancla de los meses
// ---------------------------------------------------------------------------

describe("generarMeses y generarMesesHaciaAtras con ancla", () => {
  // Con el mes financiero activo, a partir del día en que entra la nómina ya se está
  // viviendo el mes siguiente. Si el histórico se anclara en el mes natural, el "último
  // mes cerrado" se quedaría uno atrás y la comparativa del saldo de hoy se haría contra
  // un cierre de hace seis semanas en vez de contra el del mes pasado.
  it("el último mes hacia atrás es el inmediatamente anterior al ancla", () => {
    const meses = generarMesesHaciaAtras(3, { year: 2026, month: 10 });
    expect(meses.map((m) => `${m.year}-${m.month}`)).toEqual(["2026-7", "2026-8", "2026-9"]);
  });

  it("hacia adelante se empieza en el propio ancla", () => {
    const meses = generarMeses(3, { year: 2026, month: 10 });
    expect(meses.map((m) => `${m.year}-${m.month}`)).toEqual(["2026-10", "2026-11", "2026-12"]);
  });

  it("histórico y previsión encajan sin hueco ni solape", () => {
    const ancla = { year: 2027, month: 1 };
    const pasados = generarMesesHaciaAtras(2, ancla);
    const futuros = generarMeses(2, ancla);
    expect(pasados.at(-1)).toMatchObject({ year: 2026, month: 12 });
    expect(futuros[0]).toMatchObject({ year: 2027, month: 1 });
  });

  it("sin ancla se sigue contando desde el mes natural de hoy", () => {
    const hoy = new Date();
    expect(generarMeses(1)[0]).toMatchObject({ year: hoy.getFullYear(), month: hoy.getMonth() + 1 });
  });
});

// ---------------------------------------------------------------------------
// Tanda 12: previstos fijos, presupuestos y conciliación por ocurrencias
// ---------------------------------------------------------------------------

describe("ocurrenciasPendientesEnMes", () => {
  const base = {
    id: "p1",
    tipo: "gasto" as const,
    estado: "activo" as const,
    origen_calculo: "fijo" as const,
    categoria_id: "ocio",
    importe_estimado: 400,
    importe_min: null,
    importe_max: null,
    tipo_recurrencia: "recurrente" as const,
    fecha: null,
    fecha_fin: null,
  };

  const semanal = { ...base, id: "inv", categoria_id: "inversion", periodicidad: "semanal" as const, fecha_inicio: "2026-09-02", importe_estimado: 50 };
  const mensual = { ...base, id: "hipoteca", categoria_id: "hipoteca", periodicidad: "mensual" as const, fecha_inicio: "2026-01-01" };
  const presupuesto = { ...base, periodicidad: "mensual" as const, fecha_inicio: "2026-01-01", es_presupuesto: true };

  it("un previsto fijo sin conciliar cuenta entero", () => {
    expect(ocurrenciasPendientesEnMes(mensual as never, 2026, 9)).toBe(1);
  });

  it("un previsto fijo conciliado deja de contar", () => {
    const conciliaciones = contarConciliacionesPorMes([{ previsto_id: "hipoteca", periodo: "2026-09-01" }]);
    expect(ocurrenciasPendientesEnMes(mensual as never, 2026, 9, { conciliacionesPorMes: conciliaciones })).toBe(0);
  });

  it("conciliar UNA semana no borra las demás", () => {
    // Septiembre de 2026 tiene 5 miércoles desde el día 2: 2, 9, 16, 23 y 30.
    const total = ocurrenciasPendientesEnMes(semanal as never, 2026, 9);
    expect(total).toBeGreaterThan(1);

    const conciliaciones = contarConciliacionesPorMes([{ previsto_id: "inv", periodo: "2026-09-09" }]);
    expect(ocurrenciasPendientesEnMes(semanal as never, 2026, 9, { conciliacionesPorMes: conciliaciones })).toBe(total - 1);
  });

  it("nunca baja de cero aunque haya más conciliaciones que ocurrencias", () => {
    const conciliaciones = contarConciliacionesPorMes([
      { previsto_id: "hipoteca", periodo: "2026-09-01" },
      { previsto_id: "hipoteca", periodo: "2026-09-15" },
    ]);
    expect(ocurrenciasPendientesEnMes(mensual as never, 2026, 9, { conciliacionesPorMes: conciliaciones })).toBe(0);
  });

  it("un presupuesto cuenta entero mientras el mes no tenga gasto real", () => {
    expect(ocurrenciasPendientesEnMes(presupuesto as never, 2026, 10, { categoriasConMovimiento: new Set(["ocio:2026-09"]) })).toBe(1);
  });

  it("un presupuesto deja de contar en cuanto hay gasto real en su categoría", () => {
    expect(ocurrenciasPendientesEnMes(presupuesto as never, 2026, 9, { categoriasConMovimiento: new Set(["ocio:2026-09"]) })).toBe(0);
  });

  it("a un presupuesto no le afectan las conciliaciones", () => {
    // Un presupuesto no representa una transacción concreta, así que no se concilia: lo que
    // lo apaga es que su categoría tenga gasto real, no un enlace.
    const conciliaciones = contarConciliacionesPorMes([{ previsto_id: "p1", periodo: "2026-09-01" }]);
    expect(ocurrenciasPendientesEnMes(presupuesto as never, 2026, 9, { conciliacionesPorMes: conciliaciones })).toBe(1);
  });

  it("un gasto extra no apaga un previsto fijo de la misma categoría", () => {
    // Una inversión puntual que apetece hacer, o una amortización: ya está en el saldo real
    // y el previsto sigue pendiente. Los dos suman, que es lo que pidió el usuario.
    const total = ocurrenciasPendientesEnMes(semanal as never, 2026, 9);
    expect(
      ocurrenciasPendientesEnMes(semanal as never, 2026, 9, { categoriasConMovimiento: new Set(["inversion:2026-09"]) })
    ).toBe(total);
  });

  it("un previsto pausado no cuenta nunca", () => {
    expect(ocurrenciasPendientesEnMes({ ...mensual, estado: "pausado" } as never, 2026, 9)).toBe(0);
  });
});

describe("previstosCoincidentes y los presupuestos", () => {
  const movimiento = { fecha: "2026-09-10", tipo: "gasto" as const, categoria_id: "ocio", importe: -120 };
  const comun = {
    id: "x",
    tipo: "gasto" as const,
    estado: "activo" as const,
    origen_calculo: "fijo" as const,
    categoria_id: "ocio",
    importe_estimado: 120,
    importe_min: null,
    importe_max: null,
    tipo_recurrencia: "recurrente" as const,
    periodicidad: "mensual" as const,
    fecha: null,
    fecha_inicio: "2026-01-01",
    fecha_fin: null,
  };

  it("un previsto fijo del mismo importe es candidato", () => {
    expect(previstosCoincidentes(movimiento, [comun as never])).toHaveLength(1);
  });

  it("un presupuesto nunca se empareja con un movimiento", () => {
    // Un presupuesto no es un recibo que vaya a llegar: se apaga porque su categoría tiene
    // gasto real, no vinculándolo a una transacción concreta.
    expect(previstosCoincidentes(movimiento, [{ ...comun, es_presupuesto: true } as never])).toHaveLength(0);
  });
});

describe("previstosCoincidentes y el mes financiero", () => {
  // El caso real: el previsto "Nómina" arranca el 1 de septiembre y la nómina con la que se
  // vive septiembre se cobra el 28 de agosto.
  const nomina = {
    id: "nomina",
    tipo: "ingreso" as const,
    estado: "activo" as const,
    origen_calculo: "fijo" as const,
    categoria_id: "nomina",
    importe_estimado: 0,
    importe_min: 2100,
    importe_max: 2300,
    tipo_recurrencia: "recurrente" as const,
    periodicidad: "mensual" as const,
    fecha: null,
    fecha_inicio: "2026-09-01",
    fecha_fin: null,
  };
  const movimiento = { fecha: "2026-08-28", tipo: "ingreso" as const, categoria_id: "nomina", importe: 2139.89 };
  const opciones = { activo: true, diaCorte: 25, anclas: ["2026-07-30", "2026-08-28"] };

  it("por mes natural no encuentra su previsión", () => {
    // Agosto es anterior al inicio del previsto, así que no hay candidato: el movimiento no
    // se concilia y septiembre cuenta la nómina dos veces.
    expect(previstosCoincidentes(movimiento, [nomina as never])).toHaveLength(0);
  });

  it("por mes financiero sí la encuentra", () => {
    expect(
      previstosCoincidentes(movimiento, [nomina as never], (f) => mesDe(f, opciones))
    ).toHaveLength(1);
  });
});

describe("ocurrenciasPendientesEnMes y las subcategorías", () => {
  // El caso real: el presupuesto está en "Ocio" y el gasto cae en "Restaurantes", que es
  // hija suya y tiene 63 movimientos. Comparando ids en crudo, el presupuesto de Ocio no se
  // apagaba nunca en un mes en el que solo se hubiera gastado en Restaurantes.
  const presupuestoOcio = {
    id: "ocio",
    tipo: "gasto" as const,
    estado: "activo" as const,
    origen_calculo: "fijo" as const,
    categoria_id: "ocio",
    importe_estimado: 400,
    importe_min: null,
    importe_max: null,
    tipo_recurrencia: "recurrente" as const,
    periodicidad: "mensual" as const,
    fecha: null,
    fecha_inicio: "2026-01-01",
    fecha_fin: null,
    es_presupuesto: true,
  };

  // Quien construye el conjunto mete una clave por la categoría del movimiento y otra por
  // la de su padre, así que un gasto en Restaurantes aporta las dos.
  const gastoEnRestaurantes = new Set(["restaurantes:2026-09", "ocio:2026-09"]);

  it("el gasto en la subcategoría apaga el presupuesto del padre", () => {
    expect(
      ocurrenciasPendientesEnMes(presupuestoOcio as never, 2026, 9, {
        categoriasConMovimiento: gastoEnRestaurantes,
      })
    ).toBe(0);
  });

  it("el gasto en el padre no apaga un presupuesto puesto sobre la hija", () => {
    // Si se resolvieran los dos lados al padre, esto sería imposible de expresar.
    const presupuestoRestaurantes = { ...presupuestoOcio, id: "rest", categoria_id: "restaurantes" };
    expect(
      ocurrenciasPendientesEnMes(presupuestoRestaurantes as never, 2026, 9, {
        categoriasConMovimiento: new Set(["ocio:2026-09"]),
      })
    ).toBe(1);
  });
});

describe("categoriaCoincideConPrevisto", () => {
  // Todas estas cuelgan de "Vivienda": si se resolvieran los dos lados al padre, la
  // previsión del alquiler ofrecería como candidato el recibo de la comunidad.
  const padre = (id: string) =>
    ({ alquiler: "vivienda", comunidad: "vivienda", hipoteca: "vivienda", restaurantes: "ocio" })[id] ?? id;

  it("coincide la categoría exacta", () => {
    expect(categoriaCoincideConPrevisto("alquiler", "alquiler", padre)).toBe(true);
  });

  it("coincide un movimiento de una hija con una previsión sobre el padre", () => {
    expect(categoriaCoincideConPrevisto("restaurantes", "ocio", padre)).toBe(true);
  });

  it("NO coinciden dos hermanas del mismo padre", () => {
    expect(categoriaCoincideConPrevisto("comunidad", "alquiler", padre)).toBe(false);
    expect(categoriaCoincideConPrevisto("hipoteca", "comunidad", padre)).toBe(false);
  });

  it("NO coincide un movimiento del padre con una previsión sobre la hija", () => {
    expect(categoriaCoincideConPrevisto("ocio", "restaurantes", padre)).toBe(false);
  });

  it("sin categoría no coincide con nada", () => {
    expect(categoriaCoincideConPrevisto(null, "ocio", padre)).toBe(false);
    expect(categoriaCoincideConPrevisto("ocio", null, padre)).toBe(false);
  });
});
