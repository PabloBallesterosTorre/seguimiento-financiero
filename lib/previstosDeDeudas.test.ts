import { describe, expect, it } from "vitest";
import { previstosDeDeudas } from "./previstosDeDeudas";
import { ocurrenciasEnMes } from "./prevision";

const deuda = {
  id: "d1",
  nombre: "Hipoteca",
  cuota: "591.83",
  capital_pendiente: "143503.44",
  valor_residual: null,
  periodicidad: "mensual",
  fecha_inicio: "2026-06-01",
  fecha_fin: "2053-08-31",
  cuenta_id: "c1",
  categoria_id: "cat1",
};

describe("previstosDeDeudas", () => {
  it("genera la cuota mensual desde la deuda", () => {
    const [p] = previstosDeDeudas([deuda], []);
    expect(p).toMatchObject({ id: "deuda:d1", importe_estimado: 591.83, cuenta_id: "c1", categoria_id: "cat1", tipo: "gasto" });
    expect(ocurrenciasEnMes(p, 2026, 12)).toBe(1);
    expect(ocurrenciasEnMes(p, 2053, 9)).toBe(0);
  });

  it("no la genera si ya hay un previsto activo de esa categoría, ni si la deuda está pagada", () => {
    expect(previstosDeDeudas([deuda], [{ categoria_id: "cat1", estado: "activo", tipo: "gasto" }])).toHaveLength(0);
    expect(previstosDeDeudas([{ ...deuda, capital_pendiente: 0 }], [])).toHaveLength(0);
    expect(previstosDeDeudas([{ ...deuda, capital_pendiente: 3000, valor_residual: 3000 }], [])).toHaveLength(0);
    expect(previstosDeDeudas([deuda], [{ categoria_id: "cat1", estado: "pausado", tipo: "gasto" }])).toHaveLength(1);
  });
});
