import { describe, expect, it } from "vitest";
import { ventanaMedia } from "./ventanaMedia";
import type { OpcionesMesFinanciero } from "./mesFinanciero";

// Nóminas reales de Pablo: 28-08, 29-09, 28-10 y 26-11 de 2026.
const opciones = (hoy: string, extra: string[] = []): OpcionesMesFinanciero => ({
  activo: true,
  diaCorte: 25,
  anclas: ["2026-08-28", "2026-09-29", "2026-10-28", "2026-11-26", ...extra],
  hoy,
});

describe("ventanaMedia", () => {
  it("sin fecha de inicio no hay ventana (la media de siempre)", () => {
    expect(ventanaMedia(null, "2026-12-14", opciones("2026-12-14"))).toBeNull();
  });

  it("hoy: los 3 meses completos desde la nómina del 28-08, sin el mes en curso", () => {
    expect(ventanaMedia("2026-08-28", "2026-12-14", opciones("2026-12-14"))).toEqual({
      desde: "2026-08-28",
      hasta: "2026-11-25",
      meses: 3,
    });
  });

  it("crece un mes cada vez que se cierra uno", () => {
    const v = ventanaMedia("2026-08-28", "2027-01-05", opciones("2027-01-05", ["2026-12-28"]));
    expect(v).toEqual({ desde: "2026-08-28", hasta: "2026-12-27", meses: 4 });
  });

  it("con más de 12 meses deja fuera los más antiguos", () => {
    const anclas = Array.from({ length: 14 }, (_, k) => {
      const d = new Date(Date.UTC(2026, 11 + k, 28));
      return d.toISOString().slice(0, 10);
    });
    const v = ventanaMedia("2026-08-28", "2028-02-10", opciones("2028-02-10", anclas))!;
    expect(v.meses).toBe(12);
    expect(v.desde > "2026-08-28").toBe(true);
    expect(v.hasta).toBe("2028-01-27");
  });

  it("antes de cerrar el primer mes no hay ventana", () => {
    expect(ventanaMedia("2026-08-28", "2026-09-10", opciones("2026-09-10"))).toBeNull();
  });
});
