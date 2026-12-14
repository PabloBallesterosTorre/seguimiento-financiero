import { describe, expect, it } from "vitest";
import { conciliacionesAutomaticas, type MovimientoConciliable } from "./conciliacionAutomatica";
import type { MovimientoPrevisto } from "./prevision";

const previsto = (p: Partial<MovimientoPrevisto> & { id: string }): MovimientoPrevisto => ({
  descripcion: p.id,
  categoria_id: null,
  cuenta_id: "personal",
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
  es_presupuesto: false,
  ...p,
});

const mov = (m: Partial<MovimientoConciliable> & { id: string; fecha: string; importe: number }): MovimientoConciliable => ({
  tipo: m.importe > 0 ? "ingreso" : "gasto",
  cuenta_id: "personal",
  categoria_id: null,
  ...m,
});

describe("conciliacionesAutomaticas", () => {
  const nomina = previsto({ id: "nomina", tipo: "ingreso", categoria_id: "cat-nomina", importe_estimado: 2238.24 });
  const extra = previsto({
    id: "extra",
    tipo: "ingreso",
    categoria_id: "cat-extra",
    importe_estimado: 2350,
    periodicidad: "semestral",
    fecha_inicio: "2026-06-01",
  });
  const vanguard = [
    previsto({ id: "us500", categoria_id: "cat-inv", importe_estimado: 50, periodicidad: "semanal", fecha_inicio: "2026-01-07" }),
    previsto({ id: "ftse", categoria_id: "cat-inv", importe_estimado: 50, periodicidad: "semanal", fecha_inicio: "2026-01-07" }),
    previsto({ id: "em", categoria_id: "cat-inv", importe_estimado: 25, periodicidad: "semanal", fecha_inicio: "2026-01-07" }),
  ];
  const opciones = { esCategoriaInversion: (id: string | null) => id === "cat-inv" };

  it("concilia la nómina y la paga extra con su movimiento real", () => {
    const r = conciliacionesAutomaticas(
      [nomina, extra],
      [
        mov({ id: "m1", fecha: "2026-12-01", importe: 2169.83, categoria_id: "cat-nomina" }),
        mov({ id: "m2", fecha: "2026-12-03", importe: 2348.26, categoria_id: "cat-extra" }),
      ],
      []
    );
    expect(r.map((c) => `${c.previsto_id}:${c.movimiento_real_id}`)).toEqual(["nomina:m1", "extra:m2"]);
  });

  it("no concilia si el importe no se parece o si ya hay una manual", () => {
    expect(
      conciliacionesAutomaticas([nomina], [mov({ id: "m1", fecha: "2026-12-01", importe: 500, categoria_id: "cat-nomina" })], [])
    ).toEqual([]);
    expect(
      conciliacionesAutomaticas(
        [nomina],
        [mov({ id: "m1", fecha: "2026-12-01", importe: 2200, categoria_id: "cat-nomina" })],
        [{ previsto_id: "nomina", periodo: "2026-12-01", movimiento_real_id: "otro" }]
      )
    ).toEqual([]);
  });

  it("un pago categorizado desde otra cuenta cumple (hipoteca de Marta desde Trade Republic)", () => {
    const hipoteca = previsto({ id: "hip", categoria_id: "cat-hip", importe_estimado: 363 });
    const r = conciliacionesAutomaticas(
      [hipoteca],
      [mov({ id: "m1", fecha: "2026-12-11", importe: -363, categoria_id: "cat-hip", cuenta_id: "trade" })],
      []
    );
    expect(r.map((c) => c.movimiento_real_id)).toEqual(["m1"]);
  });

  it("con dos previstos iguales, prefiere el de la cuenta del movimiento", () => {
    const enPersonal = previsto({ id: "p1", categoria_id: "cat-x", importe_estimado: 100 });
    const enComun = previsto({ id: "p2", categoria_id: "cat-x", importe_estimado: 100, cuenta_id: "comun" });
    const r = conciliacionesAutomaticas(
      [enPersonal, enComun],
      [mov({ id: "m1", fecha: "2026-12-05", importe: -100, categoria_id: "cat-x", cuenta_id: "comun" })],
      []
    );
    expect(r.map((c) => c.previsto_id)).toEqual(["p2"]);
  });

  it("una ejecución del bróker sin categoría de otra cuenta no cumple", () => {
    expect(
      conciliacionesAutomaticas(
        [vanguard[0]],
        [mov({ id: "a1", fecha: "2026-12-02", importe: -50, tipo: "inversion", cuenta_id: "otra" })],
        [],
        opciones
      )
    ).toEqual([]);
  });

  it("aportaciones del bróker sin categoría: una por previsto y semana, por importe", () => {
    const ejecuciones = [
      mov({ id: "a1", fecha: "2026-12-02", importe: -50, tipo: "inversion" }),
      mov({ id: "a2", fecha: "2026-12-02", importe: -50, tipo: "inversion" }),
      mov({ id: "a3", fecha: "2026-12-03", importe: -25, tipo: "inversion" }),
      mov({ id: "a4", fecha: "2026-12-02", importe: -4.2, tipo: "inversion" }), // saveback: no casa
      mov({ id: "a5", fecha: "2026-12-09", importe: -50, tipo: "inversion" }),
      mov({ id: "a6", fecha: "2026-12-09", importe: -50, tipo: "inversion" }),
      mov({ id: "a7", fecha: "2026-12-10", importe: -25, tipo: "inversion" }),
    ];
    const r = conciliacionesAutomaticas(vanguard, ejecuciones, [], opciones);
    const porPrevisto = (id: string) => r.filter((c) => c.previsto_id === id).length;
    expect(porPrevisto("us500")).toBe(2);
    expect(porPrevisto("ftse")).toBe(2);
    expect(porPrevisto("em")).toBe(2);
    expect(r.some((c) => c.movimiento_real_id === "a4")).toBe(false);
  });

  it("un movimiento no cumple dos previstos ni un previsto más ocurrencias de las que tiene", () => {
    const r = conciliacionesAutomaticas(
      [nomina],
      [
        mov({ id: "m1", fecha: "2026-12-01", importe: 2200, categoria_id: "cat-nomina" }),
        mov({ id: "m2", fecha: "2026-12-15", importe: 2200, categoria_id: "cat-nomina" }),
      ],
      []
    );
    expect(r).toHaveLength(1);
    expect(r[0].movimiento_real_id).toBe("m1");
  });

  it("los presupuestos no se concilian", () => {
    const presupuesto = previsto({ id: "ocio", categoria_id: "cat-ocio", es_presupuesto: true });
    expect(
      conciliacionesAutomaticas([presupuesto], [mov({ id: "m1", fecha: "2026-12-01", importe: -100, categoria_id: "cat-ocio" })], [])
    ).toEqual([]);
  });
});
