import { describe, expect, it } from "vitest";
import { calcularDineroDisponible, calcularPatrimonio, patrimonioConDeuda, valorActivo } from "./patrimonio";

describe("valorActivo", () => {
  it("cuenta tu parte del valor actual", () => {
    expect(valorActivo({ valor_actual: 200000, porcentaje_propiedad: 50 })).toBe(100000);
  });
  it("un activo vendido vale 0", () => {
    expect(valorActivo({ valor_actual: 9000, porcentaje_propiedad: 100, fecha_venta: "2026-01-01" })).toBe(0);
  });
  it("sin valoración vale 0", () => {
    expect(valorActivo({ valor_actual: null, porcentaje_propiedad: 100 })).toBe(0);
  });
});

describe("calcularPatrimonio", () => {
  const datos = {
    cuentas: [{ saldo_actual: 1000 }, { saldo_actual: 500.5 }],
    inversiones: [{ valor_actual: 3000 }, { valor_actual: null, coste_neto: 200 }],
    activos: [{ valor_actual: 150000, porcentaje_propiedad: 100 }, { valor_actual: 5000, porcentaje_propiedad: 100, fecha_venta: "2025-05-01" }],
    deudas: [{ capital_pendiente: 120000 }],
  };
  it("con deuda resta el capital pendiente", () => {
    const p = calcularPatrimonio(datos, true);
    expect(p).toEqual({ liquidez: 1500.5, inversion: 3200, activos: 150000, deuda: 120000, total: 34700.5 });
  });
  it("sin deuda no la resta", () => {
    expect(calcularPatrimonio(datos, false).total).toBe(154700.5);
  });
});

describe("patrimonioConDeuda", () => {
  it("por defecto, con deuda", () => {
    expect(patrimonioConDeuda(null)).toBe(true);
  });
  it("la elección recordada manda sobre el defecto", () => {
    expect(patrimonioConDeuda({ patrimonio_con_deuda_defecto: true, patrimonio_con_deuda_elegido: false })).toBe(false);
    expect(patrimonioConDeuda({ patrimonio_con_deuda_defecto: false, patrimonio_con_deuda_elegido: null })).toBe(false);
  });
});

describe("calcularDineroDisponible", () => {
  it("separa ingresos, gastos, aportaciones y rescates; los traspasos no cuentan", () => {
    const r = calcularDineroDisponible(
      [
        { tipo: "ingreso", importe: 2000 },
        { tipo: "gasto", importe: -800 },
        { tipo: "traspaso", importe: -300 },
        { tipo: "traspaso", importe: 300 },
        { tipo: "inversion", importe: -500 },
        { tipo: "inversion", importe: 650 },
      ],
      [
        { tipo: "compra", importe: 500 },
        { tipo: "venta", importe: -650, coste_vendido: 600, resultado: 50 },
      ]
    );
    expect(r).toEqual({ ingresos: 2050, gastos: 800, aportaciones: 500, rescates: 600, resultado: 1350 });
  });
  it("una venta con pérdida suma la pérdida a gastos", () => {
    const r = calcularDineroDisponible([], [{ tipo: "venta", importe: -90, coste_vendido: 100, resultado: -10 }]);
    expect(r.gastos).toBe(10);
    expect(r.rescates).toBe(100);
    expect(r.resultado).toBe(90);
  });
});
