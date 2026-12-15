import { describe, expect, it } from "vitest";
import { pendientesPorMedia, type MovimientoParaMedia } from "./pendientePorMedia";

const ventana = { desde: "2026-08-28", hasta: "2026-11-25", meses: 3 };
const mensual = (cat: string, importe: number, fechas: string[], extra: Partial<MovimientoParaMedia> = {}) =>
  fechas.map((fecha) => ({ fecha, importe, tipo: "gasto", categoria_id: cat, ...extra }));
const fechasVentana = ["2026-09-02", "2026-09-20", "2026-10-02", "2026-10-20", "2026-11-02", "2026-11-20"];

describe("pendientesPorMedia", () => {
  const base = {
    categorias: [
      { id: "gim", categoria_padre_id: null },
      { id: "ocio", categoria_padre_id: null },
      { id: "iva", categoria_padre_id: null, no_se_repite: true },
    ],
    hoy: "2026-12-15",
    ventana,
    inicioPeriodo: "2026-11-26",
    categoriasPorPrevisto: new Set<string>(),
  };

  it("estima con la media lo que falta por gastar, sin bajar de 0", () => {
    const movimientos = [
      ...mensual("gim", -23.5, fechasVentana), // media 47 €/mes
      ...mensual("ocio", -100, fechasVentana), // media 200 €/mes
      { fecha: "2026-12-01", importe: -250, tipo: "gasto", categoria_id: "ocio" }, // ya se pasó
      { fecha: "2026-12-02", importe: -20, tipo: "gasto", categoria_id: "gim" },
    ];
    const r = pendientesPorMedia({ ...base, movimientos });
    expect(r).toEqual([{ categoria_id: "gim", importe: -27, media: 47, gastado: 20 }]);
  });

  it("no estima lo que va por previsto, lo que no se repite ni lo puntual", () => {
    const movimientos = [
      ...mensual("gim", -23.5, fechasVentana),
      ...mensual("iva", -300, fechasVentana),
      ...mensual("ocio", -100, fechasVentana, { repeticion: "no_se_repite" }),
      ...mensual("sub", -10, fechasVentana.slice(0, 4)), // 4 movimientos: literal
    ];
    const r = pendientesPorMedia({ ...base, movimientos, categoriasPorPrevisto: new Set(["gim"]) });
    expect(r).toEqual([]);
  });

  it("usa la subcategoría y respeta el previsto de la categoría padre", () => {
    const categorias = [...base.categorias, { id: "spotify", categoria_padre_id: "subs" }];
    const movimientos = mensual("subs", -10.495, fechasVentana, { subcategoria_id: "spotify" });
    expect(pendientesPorMedia({ ...base, categorias, movimientos })).toEqual([
      { categoria_id: "spotify", importe: -20.99, media: 20.99, gastado: 0 },
    ]);
    expect(pendientesPorMedia({ ...base, categorias, movimientos, categoriasPorPrevisto: new Set(["subs"]) })).toEqual([]);
  });
});
