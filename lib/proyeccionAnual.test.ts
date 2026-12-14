import { describe, expect, it } from "vitest";
import { agruparPorAnios } from "./proyeccionAnual";
import type { Cifras, MesProyectado } from "./proyeccion";

const cifras = (liquidez: number): Cifras => ({
  liquidez,
  inversion: 10,
  activos: 0,
  deuda: 5,
  patrimonioConDeuda: liquidez + 5,
  patrimonioSinDeuda: liquidez + 10,
  ingresos: 0,
  gastos: 0,
  aportaciones: 0,
});
const mes = (m: string, l: number): MesProyectado => ({
  mes: m,
  vistas: { personal: cifras(l), conjunto: cifras(l * 2), total: cifras(l * 3) },
});

describe("agruparPorAnios", () => {
  it("agrupa por año con las cifras del último mes y conserva los meses", () => {
    const anios = agruparPorAnios([mes("2026-12", 1), mes("2027-01", 2), mes("2027-02", 3)], "conjunto");
    expect(anios.map((a) => a.etiqueta)).toEqual(["2026", "2027"]);
    expect(anios[1].liquidez).toBe(6);
    expect(anios[1].meses.map((m) => m.liquidez)).toEqual([4, 6]);
    expect(anios[0].patrimonioSinDeuda).toBe(12);
  });
});
