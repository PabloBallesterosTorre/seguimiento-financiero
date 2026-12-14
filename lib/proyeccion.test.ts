import { describe, expect, it } from "vitest";
import {
  proyectar,
  seRepite,
  type CategoriaProyeccion,
  type CuentaProyeccion,
  type DatosProyeccion,
  type MovimientoHistorico,
} from "./proyeccion";

const cuenta = (p: Partial<CuentaProyeccion> = {}): CuentaProyeccion => ({
  id: "c1",
  nombre: "Personal",
  ambito: "personal",
  saldo: 0,
  abierta: true,
  esRemunerada: false,
  tipoInteres: null,
  periodicidadPagoInteres: null,
  ...p,
});

const cat = (id: string, p: Partial<CategoriaProyeccion> = {}): CategoriaProyeccion => ({
  id,
  nombre: id,
  padreId: null,
  noSeRepite: false,
  importeFijo: null,
  ...p,
});

const mov = (fecha: string, importe: number, categoriaId: string, p: Partial<MovimientoHistorico> = {}): MovimientoHistorico => ({
  fecha,
  importe,
  tipo: importe >= 0 ? "ingreso" : "gasto",
  cuentaId: "c1",
  categoriaId,
  repeticion: "categoria",
  ...p,
});

const base = (p: Partial<DatosProyeccion> = {}): DatosProyeccion => ({
  hoy: "2026-12-11",
  meses: 24,
  cuentas: [cuenta()],
  movimientos: [],
  categorias: [],
  deudas: [],
  inversiones: [],
  activos: [],
  apuntes: [],
  ...p,
});

const liquidez = (r: ReturnType<typeof proyectar>, i: number, vista: "personal" | "conjunto" | "total" = "total") =>
  r.meses[i].vistas[vista].liquidez;

describe("proyectar: horizonte", () => {
  it("empieza el mes siguiente y llega a 30 años por defecto", () => {
    const r = proyectar(base({ meses: undefined }));
    expect(r.meses).toHaveLength(360);
    expect(r.meses[0].mes).toBe("2027-01");
    expect(r.meses[359].mes).toBe("2056-12");
  });
});

describe("proyectar: categorías literales y medias", () => {
  it("una categoría con 4 movimientos o menos en el año se repite literal en su mes", () => {
    const r = proyectar(
      base({
        categorias: [cat("ibi")],
        movimientos: [mov("2026-07-06", -129.21, "ibi")],
      })
    );
    // Julio de 2027 es el índice 6.
    expect(liquidez(r, 5)).toBe(0);
    expect(liquidez(r, 6)).toBe(-129.21);
    expect(liquidez(r, 18)).toBe(-258.42);
    expect(r.categorias).toContainEqual({ categoriaId: "ibi", modo: "literal", movimientosAnio: 1 });
  });

  it("con más de 4 movimientos se usa la media de los últimos 12 meses", () => {
    const movimientos = Array.from({ length: 12 }, (_, k) =>
      mov(`${k === 0 ? 2025 : 2026}-${String(k === 0 ? 12 : k).padStart(2, "0")}-15`, -100, "super")
    );
    const r = proyectar(base({ categorias: [cat("super")], movimientos }));
    expect(liquidez(r, 0)).toBe(-100);
    expect(liquidez(r, 11)).toBe(-1200);
    expect(r.categorias).toContainEqual({ categoriaId: "super", modo: "media", movimientosAnio: 11 });
  });

  it("con ventana de la media: solo los meses completos desde la fecha de inicio, con saldos netos", () => {
    const movimientos = [
      mov("2026-07-15", -900, "super"), // anterior al inicio: no cuenta
      mov("2026-08-10", -900, "super"),
      mov("2026-08-30", -100, "super"),
      mov("2026-09-15", -100, "super"),
      mov("2026-10-15", -150, "super"),
      mov("2026-10-20", 50, "super"), // devolución: resta
      mov("2026-11-15", -100, "super"),
      mov("2026-12-01", -500, "super"), // mes en curso: no cuenta
    ];
    const ventanaMedia = { desde: "2026-08-28", hasta: "2026-11-25", meses: 3 };
    // (−100 −100 −150 +50 −100) / 3 = −133,33 €/mes.
    const r = proyectar(base({ categorias: [cat("super")], movimientos, ventanaMedia }));
    expect(liquidez(r, 0)).toBeCloseTo(-400 / 3, 2);
  });

  it("una categoría nueva se divide por los meses que lleva, no por 12", () => {
    const movimientos = ["2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01", "2026-12-05"].map((f) =>
      mov(f, -50, "gym")
    );
    // 300 € en 5 meses (agosto a diciembre) = 60 €/mes.
    const r = proyectar(base({ categorias: [cat("gym")], movimientos }));
    expect(liquidez(r, 0)).toBe(-60);
  });

  it("los traspasos, la inversión y lo que no tiene categoría no cuentan", () => {
    const r = proyectar(
      base({
        categorias: [cat("x")],
        movimientos: [
          mov("2026-06-01", -500, "x", { tipo: "traspaso" }),
          mov("2026-06-01", -500, "x", { tipo: "inversion" }),
          mov("2026-06-01", -500, null as unknown as string, { categoriaId: null }),
        ],
      })
    );
    expect(liquidez(r, 5)).toBe(0);
    expect(r.avisos.some((a) => a.includes("sin categoría"))).toBe(true);
  });
});

describe("proyectar: no se repite", () => {
  it("el movimiento manda sobre la categoría", () => {
    const cats = new Map([["c", { noSeRepite: true, padreId: null }]]);
    expect(seRepite("categoria", cats.get("c"), cats)).toBe(false);
    expect(seRepite("se_repite", cats.get("c"), cats)).toBe(true);
    expect(seRepite("no_se_repite", { noSeRepite: false, padreId: null }, cats)).toBe(false);
    // La subcategoría hereda la marca de su categoría padre.
    expect(seRepite("categoria", { noSeRepite: false, padreId: "c" }, cats)).toBe(false);
  });

  it("deja fuera el movimiento marcado y proyecta el resto", () => {
    const r = proyectar(
      base({
        categorias: [cat("regalos")],
        movimientos: [
          mov("2026-06-01", -300, "regalos", { repeticion: "no_se_repite" }),
          mov("2026-09-01", -40, "regalos"),
        ],
      })
    );
    expect(liquidez(r, 5)).toBe(0);
    expect(liquidez(r, 8)).toBe(-40);
  });
});

describe("proyectar: importe fijado (bonus)", () => {
  it("usa el importe fijado en su mes y su cuenta, en vez del histórico", () => {
    const r = proyectar(
      base({
        categorias: [cat("bonus", { importeFijo: { importe: 5000, tipo: "ingreso", mes: 4, cuentaId: "c1" } })],
        movimientos: [mov("2026-04-20", 3000, "bonus")],
      })
    );
    expect(liquidez(r, 2)).toBe(0);
    expect(liquidez(r, 3)).toBe(5000);
    expect(r.meses[3].vistas.total.ingresos).toBe(5000);
  });
});

describe("proyectar: deuda", () => {
  const deuda = {
    id: "d1",
    nombre: "Préstamo",
    ambito: "personal" as const,
    cuentaId: "c1",
    capitalPendiente: 1000,
    cuota: 100,
    tipoInteres: 0,
    periodicidad: "mensual",
    valorResidual: 0,
    categoriaId: "cuota",
  };

  it("baja el capital por la parte de capital y cobra la cuota desde su cuenta", () => {
    const r = proyectar(base({ cuentas: [cuenta({ saldo: 2000 })], deudas: [deuda] }));
    expect(r.meses[0].vistas.total.deuda).toBe(900);
    expect(liquidez(r, 0)).toBe(1900);
    expect(r.meses[9].vistas.total.deuda).toBe(0);
    expect(liquidez(r, 12)).toBe(1000);
    expect(r.meses[0].vistas.total.patrimonioConDeuda).toBe(1000);
    expect(r.meses[0].vistas.total.patrimonioSinDeuda).toBe(1900);
  });

  it("las cuotas del histórico no se cuentan otra vez en la media", () => {
    const movimientos = Array.from({ length: 6 }, (_, k) => mov(`2026-0${k + 1}-05`, -100, "cuota"));
    const r = proyectar(base({ cuentas: [cuenta({ saldo: 2000 })], deudas: [deuda], categorias: [cat("cuota")], movimientos }));
    expect(liquidez(r, 0)).toBe(1900);
    expect(r.categorias).toContainEqual({ categoriaId: "cuota", modo: "calendario", movimientosAnio: 0 });
  });

  it("paga el valor residual al final", () => {
    const r = proyectar(
      base({ cuentas: [cuenta({ saldo: 2000 })], deudas: [{ ...deuda, capitalPendiente: 300, valorResidual: 100 }] })
    );
    // Mes 1: 100 de capital (queda 200). Mes 2: 100 (queda 100 = residual) y se paga.
    expect(r.meses[1].vistas.total.deuda).toBe(0);
    expect(liquidez(r, 1)).toBe(1700);
  });
});

describe("proyectar: inversiones", () => {
  it("crece con su rentabilidad y sus aportaciones, que salen de la cuenta sin ser gasto", () => {
    const r = proyectar(
      base({
        meses: 12,
        cuentas: [cuenta({ saldo: 10000 })],
        inversiones: [
          {
            id: "i1",
            nombre: "Fondo",
            ambito: "personal",
            cuentaId: "c1",
            valor: 1000,
            rentabilidadAnual: 12,
            aportacion: { importe: 100, periodicidad: "mensual", cuentaId: "c1" },
          },
        ],
      })
    );
    const ultimo = r.meses[11].vistas.total;
    expect(ultimo.liquidez).toBe(8800);
    expect(ultimo.aportaciones).toBe(100);
    expect(ultimo.gastos).toBe(0);
    // 1000 × 1,12 más 12 aportaciones que también rentan: más de 2.320.
    expect(ultimo.inversion).toBeGreaterThan(2320);
    expect(ultimo.inversion).toBeLessThan(2400);
  });

  it("sin rentabilidad esperada se mantiene y avisa", () => {
    const r = proyectar(
      base({ inversiones: [{ id: "i1", nombre: "Fondo", ambito: null, cuentaId: null, valor: 500, rentabilidadAnual: null, aportacion: null }] })
    );
    expect(r.meses[23].vistas.total.inversion).toBe(500);
    expect(r.avisos.some((a) => a.includes("rentabilidad esperada"))).toBe(true);
    expect(r.avisos.some((a) => a.includes("propiedad"))).toBe(true);
  });
});

describe("proyectar: intereses de cuenta remunerada", () => {
  it("se calculan mes a mes con interés compuesto y se abonan según la periodicidad", () => {
    const r = proyectar(
      base({
        meses: 12,
        cuentas: [cuenta({ saldo: 12000, esRemunerada: true, tipoInteres: 2.4, periodicidadPagoInteres: "mensual" })],
      })
    );
    const intereses = r.interesesPorCuenta.c1;
    expect(intereses).toHaveLength(12);
    expect(intereses[0].devengado).toBe(24);
    // El segundo mes rinde sobre 12.024.
    expect(intereses[1].devengado).toBeCloseTo(24.05, 2);
    expect(liquidez(r, 11)).toBeGreaterThan(12290);
  });

  it("con abono trimestral el interés no rinde hasta que se abona", () => {
    const r = proyectar(
      base({
        meses: 6,
        cuentas: [cuenta({ saldo: 12000, esRemunerada: true, tipoInteres: 2.4, periodicidadPagoInteres: "trimestral" })],
      })
    );
    const intereses = r.interesesPorCuenta.c1;
    expect(intereses[0].abonado).toBe(0);
    expect(intereses[1].devengado).toBe(24);
    expect(intereses[2].abonado).toBe(72); // marzo
    expect(intereses[3].devengado).toBeCloseTo(24.14, 2);
  });

  it("el saldo incluye los movimientos previstos de la cuenta", () => {
    const r = proyectar(
      base({
        meses: 2,
        cuentas: [cuenta({ saldo: 0, esRemunerada: true, tipoInteres: 12, periodicidadPagoInteres: "mensual" })],
        apuntes: [{ fecha: "2027-01-10", importe: 1000, cuentaId: "c1", descripcion: "Ingreso" }],
      })
    );
    expect(r.interesesPorCuenta.c1[0].devengado).toBe(10);
  });

  it("los intereses cobrados en el histórico no se cuentan otra vez", () => {
    const movimientos = Array.from({ length: 10 }, (_, k) => mov(`2026-0${(k % 9) + 1}-01`, 5, "intereses"));
    const r = proyectar(
      base({
        meses: 1,
        cuentas: [cuenta({ saldo: 0, esRemunerada: true, tipoInteres: 1, periodicidadPagoInteres: "mensual" })],
        categorias: [cat("intereses")],
        categoriasIntereses: ["intereses"],
        movimientos,
      })
    );
    expect(liquidez(r, 0)).toBe(0);
  });

  it("una cuenta cerrada no estima intereses ni recibe apuntes", () => {
    const r = proyectar(
      base({
        meses: 1,
        cuentas: [cuenta({ saldo: 0, abierta: false, esRemunerada: true, tipoInteres: 2, periodicidadPagoInteres: "mensual" })],
        apuntes: [{ fecha: "2027-01-10", importe: 1000, cuentaId: "c1", descripcion: "X" }],
      })
    );
    expect(r.interesesPorCuenta.c1).toBeUndefined();
    expect(liquidez(r, 0)).toBe(0);
  });
});

describe("proyectar: vistas personal, conjunta y total", () => {
  it("cada cosa entra en la vista de su propiedad y el total es la suma", () => {
    const r = proyectar(
      base({
        meses: 1,
        cuentas: [cuenta({ saldo: 100 }), cuenta({ id: "c2", ambito: "conjunto", saldo: 50 })],
        activos: [{ id: "a1", nombre: "Piso", ambito: "conjunto", valor: 200000, cuentaId: "c2" }],
      })
    );
    const { personal, conjunto, total } = r.meses[0].vistas;
    expect(personal.liquidez).toBe(100);
    expect(conjunto.liquidez).toBe(50);
    expect(conjunto.activos).toBe(200000);
    expect(total.patrimonioConDeuda).toBe(200150);
  });
});
