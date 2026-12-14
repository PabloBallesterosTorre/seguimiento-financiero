import { describe, expect, it } from "vitest";
import {
  apuntesParaApartados,
  ingresosMediosEsperados,
  mesEstimadoMeta,
  metaAprobada,
  objetivoMensual,
  proponerApartado,
  repartirPorApartados,
  repartoVigente,
  resolverApartados,
  esCategoriaIngreso,
  traspasadoACaprichos,
  validarApartados,
  REPARTO_POR_DEFECTO,
  type CategoriaReparto,
} from "./reparto";

const ap = [
  { id: "nec", nombre: "Necesario", porcentaje: 50, tipo: "gasto" as const },
  { id: "cap", nombre: "Caprichos y ocio", porcentaje: 10, tipo: "gasto" as const },
  { id: "met", nombre: "Metas", porcentaje: 10, tipo: "metas" as const },
  { id: "inv", nombre: "Inversión", porcentaje: 15, tipo: "inversion" as const },
  { id: "aho", nombre: "Ahorro", porcentaje: 15, tipo: "ahorro" as const },
];

const cat = (c: Partial<CategoriaReparto> & { id: string }): CategoriaReparto => ({
  categoria_padre_id: null,
  es_categoria_inversion: false,
  bloque: null,
  apartado_id: null,
  ...c,
});

describe("validarApartados", () => {
  it("el reparto por defecto es válido", () => {
    expect(validarApartados(REPARTO_POR_DEFECTO)).toBeNull();
    expect(validarApartados(ap)).toBeNull();
  });
  it("tiene que sumar 100", () => {
    expect(validarApartados([{ nombre: "A", porcentaje: 90, tipo: "gasto" }])).toContain("sumar 100");
  });
  it("un solo apartado de metas, ahorro o inversión, y nombres distintos", () => {
    expect(
      validarApartados([
        { nombre: "A", porcentaje: 50, tipo: "ahorro" },
        { nombre: "B", porcentaje: 50, tipo: "ahorro" },
      ])
    ).toContain("ahorro");
    expect(
      validarApartados([
        { nombre: "A", porcentaje: 50, tipo: "gasto" },
        { nombre: "a ", porcentaje: 50, tipo: "gasto" },
      ])
    ).toContain("dos apartados");
  });
});

describe("proponerApartado", () => {
  it("sigue el criterio", () => {
    expect(proponerApartado(cat({ id: "1", bloque: "ingreso" }), undefined, ap)).toBeNull();
    expect(proponerApartado(cat({ id: "2", es_categoria_inversion: true }), undefined, ap)).toBe("inv");
    expect(proponerApartado(cat({ id: "3", bloque: "necesario" }), undefined, ap)).toBe("nec");
    expect(proponerApartado(cat({ id: "4", bloque: "capricho" }), undefined, ap)).toBe("cap");
    expect(proponerApartado(cat({ id: "5" }), undefined, ap)).toBeNull();
  });
  it("una hija sin bloque usa el de su madre", () => {
    const madre = cat({ id: "m", bloque: "capricho" });
    expect(proponerApartado(cat({ id: "h", categoria_padre_id: "m" }), madre, ap)).toBe("cap");
  });
  it("sin apartado que lo recuerde, el primero de gasto", () => {
    const solo = [
      { id: "x", nombre: "Gastos", porcentaje: 80, tipo: "gasto" as const },
      { id: "y", nombre: "Ahorro", porcentaje: 20, tipo: "ahorro" as const },
    ];
    expect(proponerApartado(cat({ id: "1", bloque: "capricho" }), undefined, solo)).toBe("x");
  });
});

describe("repartirPorApartados", () => {
  const categorias = [
    cat({ id: "nomina", bloque: "ingreso" }),
    cat({ id: "super", apartado_id: "nec" }),
    cat({ id: "cenas", apartado_id: "cap" }),
    cat({ id: "fondo", apartado_id: "inv" }),
    cat({ id: "ocio", apartado_id: "cap" }),
    cat({ id: "cine", categoria_padre_id: "ocio" }),
  ];
  const r = repartirPorApartados(
    [
      { categoria_id: "nomina", importe: 2000, cuenta_id: "c1", tipo: "ingreso" },
      { categoria_id: "super", importe: -800, cuenta_id: "c1", tipo: "gasto" },
      { categoria_id: "super", importe: 50, cuenta_id: "c1", tipo: "ingreso" }, // devolución
      { categoria_id: "cine", importe: -100, cuenta_id: "c1", tipo: "gasto" },
      { categoria_id: "fondo", importe: -200, cuenta_id: "c1", tipo: "gasto" },
      { categoria_id: null, importe: -100, cuenta_id: "tr", tipo: "inversion" }, // aportación importada
      { categoria_id: null, importe: 30, cuenta_id: "tr", tipo: "inversion" }, // rescate
      { categoria_id: null, importe: -300, cuenta_id: "c1", tipo: "traspaso" },
      { categoria_id: null, importe: 300, cuenta_id: "cap1", tipo: "traspaso" }, // entra a caprichos
      { categoria_id: null, importe: -50, cuenta_id: "cap1", tipo: "traspaso" }, // entre caprichos
      { categoria_id: null, importe: 50, cuenta_id: "cap2", tipo: "traspaso" },
      { categoria_id: "cenas", importe: -120, cuenta_id: "cap1", tipo: "gasto" }, // compra con el fondo
      { categoria_id: null, importe: -40, cuenta_id: "c1", tipo: "gasto" }, // sin categoría
    ],
    ap,
    resolverApartados(categorias),
    esCategoriaIngreso(categorias),
    new Set(["cap1", "cap2"])
  );
  it("cada cosa a su apartado", () => {
    expect(r.ingresos).toBe(2000);
    expect(r.porApartado.nec).toBe(750);
    expect(r.porApartado.cap).toBe(100);
    expect(r.porApartado.inv).toBe(270);
    expect(r.porApartado.met).toBe(300);
    expect(r.sinApartado).toBe(40);
  });
  it("el ahorro es lo que queda", () => {
    expect(r.ahorro).toBe(2000 - 750 - 100 - 270 - 300 - 40);
    expect(r.porApartado.aho).toBe(r.ahorro);
  });
});

describe("historial y objetivos", () => {
  const cambios = [
    { vigente_desde: "2026-12-14T10:00:00Z", apartados: ap },
    { vigente_desde: "2027-02-01T10:00:00Z", apartados: ap.slice(0, 2) },
  ];
  it("repartoVigente: nada antes del primero; luego el último", () => {
    expect(repartoVigente(cambios, "2026-12-13")).toBeNull();
    expect(repartoVigente(cambios, "2027-01-15")?.apartados).toHaveLength(5);
    expect(repartoVigente(cambios, "2027-03-01")?.apartados).toHaveLength(2);
  });
  it("ingresos medios: los 12 primeros meses de la previsión", () => {
    expect(ingresosMediosEsperados([...Array(12).fill(2000), 99999])).toBe(2000);
    expect(objetivoMensual(10, 2400)).toBe(240);
    expect(objetivoMensual(10, -5)).toBe(0);
  });
  it("traspasado a caprichos", () => {
    expect(
      traspasadoACaprichos(
        [
          { cuenta_id: "cap1", importe: 300, tipo: "traspaso" },
          { cuenta_id: "cap1", importe: -100, tipo: "traspaso" },
          { cuenta_id: "c1", importe: -300, tipo: "traspaso" },
          { cuenta_id: "cap1", importe: -20, tipo: "gasto" },
        ],
        new Set(["cap1"])
      )
    ).toBe(200);
  });
});

describe("metas", () => {
  it("aprobada si el fondo cubre el precio", () => {
    expect(metaAprobada({ estado: "activa", precio: 500 }, 500)).toBe(true);
    expect(metaAprobada({ estado: "activa", precio: 500 }, 499)).toBe(false);
    expect(metaAprobada({ estado: "comprada", precio: 500 }, 900)).toBe(false);
  });
  it("mes estimado", () => {
    expect(mesEstimadoMeta(500, 600, 100)).toBe(0);
    expect(mesEstimadoMeta(500, 200, 100)).toBe(2);
    expect(mesEstimadoMeta(500, 200, 0)).toBeNull();
    expect(mesEstimadoMeta(500, 200, 0, [0, 300])).toBe(1);
  });
});

describe("apuntesParaApartados", () => {
  const movs = [
    // nómina a caprichos: las dos patas en la selección
    { cuenta_id: "nomina", tipo: "traspaso", importe: -100, traspaso_grupo_id: "g1" },
    { cuenta_id: "capr", tipo: "traspaso", importe: 100, traspaso_grupo_id: "g1" },
    // nómina a una cuenta fuera de la selección
    { cuenta_id: "nomina", tipo: "traspaso", importe: -50, traspaso_grupo_id: "g2" },
    { cuenta_id: "fuera", tipo: "traspaso", importe: 50, traspaso_grupo_id: "g2" },
    { cuenta_id: "nomina", tipo: "gasto", importe: -20, traspaso_grupo_id: null },
  ];
  it("mantiene el traspaso a caprichos, anula el interno y convierte el que sale", () => {
    const r = apuntesParaApartados(movs, new Set(["nomina", "capr"]), new Set(["capr"]));
    expect(r.map((m) => `${m.cuenta_id}:${m.tipo}:${m.importe}`)).toEqual([
      "capr:traspaso:100",
      "nomina:gasto:-50",
      "nomina:gasto:-20",
    ]);
  });
});
