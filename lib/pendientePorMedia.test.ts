import { describe, expect, it } from "vitest";
import { etiquetasDeMeses, pendientesPorMedia, type MovimientoParaMedia } from "./pendientePorMedia";

const g = (fecha: string, importe: number, cat: string, extra: Partial<MovimientoParaMedia> = {}): MovimientoParaMedia => ({
  fecha,
  importe,
  tipo: "gasto",
  categoria_id: cat,
  ...extra,
});

describe("pendientesPorMedia (solo gastos fijos)", () => {
  const base = {
    categorias: [
      { id: "gim", categoria_padre_id: null },
      { id: "hogar", categoria_padre_id: null },
      { id: "iva", categoria_padre_id: null, no_se_repite: true },
      { id: "spotify", categoria_padre_id: "subs" },
    ],
    hoy: "2026-12-15",
    meses: ["2026-09", "2026-10", "2026-11"],
    mesDe: (f: string) => f.slice(0, 7),
    inicioPeriodo: "2026-12-01",
    categoriasPorPrevisto: new Set<string>(),
  };

  it("estima lo fijo (media menos lo gastado) y deja fuera lo variable", () => {
    const movimientos = [
      g("2026-09-03", -47, "gim"),
      g("2026-10-03", -47, "gim"),
      g("2026-11-03", -47, "gim"),
      g("2026-12-03", -20, "gim"),
      // Hogar: un mes a 0, no es fijo
      g("2026-09-10", -180, "hogar"),
      g("2026-10-10", -200, "hogar"),
      // Pádel: todos los meses pero varía mucho
      g("2026-09-10", -9, "padel"),
      g("2026-10-10", -17, "padel"),
      g("2026-11-10", -24, "padel"),
    ];
    expect(pendientesPorMedia({ ...base, movimientos })).toEqual([
      { categoria_id: "gim", importe: -27, media: 47, gastado: 20 },
    ]);
  });

  it("acepta variaciones de hasta un 15 % y usa la subcategoría", () => {
    const movimientos = [
      g("2026-09-05", -50, "subs", { subcategoria_id: "spotify" }),
      g("2026-10-05", -50, "subs", { subcategoria_id: "spotify" }),
      g("2026-11-05", -55.57, "subs", { subcategoria_id: "spotify" }),
    ];
    expect(pendientesPorMedia({ ...base, movimientos })).toEqual([
      { categoria_id: "spotify", importe: -51.86, media: 51.86, gastado: 0 },
    ]);
    expect(pendientesPorMedia({ ...base, movimientos, categoriasPorPrevisto: new Set(["subs"]) })).toEqual([]);
  });

  it("no estima lo que va por previsto, lo que no se repite ni con menos de 2 meses", () => {
    const fijo = (cat: string, extra: Partial<MovimientoParaMedia> = {}) =>
      ["2026-09-05", "2026-10-05", "2026-11-05"].map((f) => g(f, -10, cat, extra));
    const movimientos = [...fijo("gim"), ...fijo("iva"), ...fijo("hogar", { repeticion: "no_se_repite" })];
    expect(pendientesPorMedia({ ...base, movimientos, categoriasPorPrevisto: new Set(["gim"]) })).toEqual([]);
    expect(pendientesPorMedia({ ...base, movimientos: fijo("x"), meses: ["2026-11"] })).toEqual([]);
  });

  it("genera las etiquetas de los meses", () => {
    expect(etiquetasDeMeses("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});
