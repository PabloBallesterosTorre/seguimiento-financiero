import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseXLSX } from "./xlsx";
import { compararExcel, filasExportacion, leerImporte, type CategoriaExcel, type MovimientoExcel } from "./edicionExcel";

const categorias: CategoriaExcel[] = [
  { id: "ocio", nombre: "Ocio", categoria_padre_id: null },
  { id: "rest", nombre: "Restaurantes", categoria_padre_id: "ocio" },
  { id: "super", nombre: "Alimentación", categoria_padre_id: null },
];

const mov = (p: Partial<MovimientoExcel> & { id: string }): MovimientoExcel => ({
  fecha: "2026-12-01",
  cuenta: "Banco — Personal",
  tipo: "gasto",
  importe: -20,
  descripcion: "Bar Pepe",
  categoria_id: "ocio",
  subcategoria_id: null,
  ...p,
});

const exportar = (movs: MovimientoExcel[]) =>
  filasExportacion(movs, categorias).map((f) => f.map((v) => String(v)));

describe("filasExportacion", () => {
  it("pone la madre en Categoría y la hija en Subcategoría", () => {
    const filas = filasExportacion([mov({ id: "m1", categoria_id: "rest" }), mov({ id: "m2", categoria_id: null })], categorias);
    expect(filas[0]).toEqual(["ID", "Fecha", "Cuenta", "Tipo", "Importe", "Descripción", "Categoría", "Subcategoría"]);
    expect(filas[1].slice(5)).toEqual(["Bar Pepe", "Ocio", "Restaurantes"]);
    expect(filas[2].slice(6)).toEqual(["", ""]);
  });
});

describe("compararExcel", () => {
  it("sin tocar nada no hay cambios", () => {
    const movs = [mov({ id: "m1" }), mov({ id: "m2", categoria_id: "rest" })];
    const r = compararExcel(exportar(movs), movs, categorias);
    expect(r).toMatchObject({ cambios: [], rechazados: [], ignorados: [], sinCambios: 2, error: null });
  });

  it("aplica categoría, subcategoría y descripción", () => {
    const movs = [mov({ id: "m1" }), mov({ id: "m2" })];
    const filas = exportar(movs);
    filas[1][6] = "Ocio";
    filas[1][7] = "restaurantes"; // sin distinguir mayúsculas
    filas[2][5] = "Bar Pepe (cena)";
    const r = compararExcel(filas, movs, categorias);
    expect(r.cambios.map((c) => [c.id, c.despues.categoria_id, c.despues.descripcion, c.categoriaDespues])).toEqual([
      ["m1", "rest", "Bar Pepe", "Ocio › Restaurantes"],
      ["m2", "ocio", "Bar Pepe (cena)", "Ocio"],
    ]);
    expect(r.cambios[0].antes).toEqual({ descripcion: "Bar Pepe", categoria_id: "ocio", subcategoria_id: null });
  });

  it("no crea ni borra: filas sin ID o con ID ajeno se rechazan, y quitar filas no hace nada", () => {
    const movs = [mov({ id: "m1" }), mov({ id: "m2" })];
    const filas = exportar(movs).slice(0, 2); // se quita m2
    filas.push(["", "2026-12-02", "Banco — Personal", "gasto", "-5", "Nuevo", "Ocio", ""]);
    filas.push(["otro", "2026-12-02", "Banco — Personal", "gasto", "-5", "Ajeno", "Ocio", ""]);
    const r = compararExcel(filas, movs, categorias);
    expect(r.cambios).toEqual([]);
    expect(r.rechazados.map((x) => x.fila)).toEqual([3, 4]);
  });

  it("los campos que no se editan no se aplican y se avisa", () => {
    const movs = [mov({ id: "m1" })];
    const filas = exportar(movs);
    filas[1][4] = "-25,00";
    filas[1][1] = "2026-12-05";
    filas[1][5] = "Bar Pepe bis";
    const r = compararExcel(filas, movs, categorias);
    expect(r.ignorados).toEqual([{ fila: 2, id: "m1", campos: ["fecha", "importe"] }]);
    expect(r.cambios).toHaveLength(1);
    expect(r.cambios[0].despues.descripcion).toBe("Bar Pepe bis");
  });

  it("rechaza categorías que no existen, subcategorías de otra madre y categoría en traspasos o inversión", () => {
    const movs = [
      mov({ id: "m1" }),
      mov({ id: "m2" }),
      mov({ id: "t1", tipo: "traspaso", categoria_id: null }),
      mov({ id: "i1", tipo: "inversion", categoria_id: null }),
    ];
    const filas = exportar(movs);
    filas[1][6] = "Viajes";
    filas[2][6] = "Alimentación";
    filas[2][7] = "Restaurantes";
    filas[3][6] = "Ocio";
    filas[4][6] = "Ocio";
    const r = compararExcel(filas, movs, categorias);
    expect(r.cambios).toEqual([]);
    expect(r.rechazados.map((x) => x.id)).toEqual(["m1", "m2", "t1", "i1"]);
  });

  it("dejar la categoría vacía la quita; la descripción vacía se rechaza", () => {
    const movs = [mov({ id: "m1" }), mov({ id: "m2" })];
    const filas = exportar(movs);
    filas[1][6] = "";
    filas[2][5] = "";
    const r = compararExcel(filas, movs, categorias);
    expect(r.cambios.map((c) => [c.id, c.despues.categoria_id, c.categoriaDespues])).toEqual([["m1", null, "Sin categoría"]]);
    expect(r.rechazados.map((x) => x.id)).toEqual(["m2"]);
  });

  it("sin la cabecera esperada no hace nada", () => {
    expect(compararExcel([["a", "b"]], [], categorias).error).toMatch(/columnas/);
  });

  it("lee importes en formato español o inglés", () => {
    expect(leerImporte("-1.234,56")).toBe(-1234.56);
    expect(leerImporte("-1234.56")).toBe(-1234.56);
    expect(leerImporte("20,5 €")).toBe(20.5);
    expect(leerImporte("abc")).toBeNull();
  });

  it("ida y vuelta por un .xlsx de verdad: sin tocar nada no cambia nada", () => {
    const movs = [
      mov({ id: "0579276a-4e46-4935-8f4b-d0e8684a0289", importe: -1234.56, descripcion: "Outgoing transfer for Marta (+" }),
      mov({ id: "1af3a0b3-4769-49b4-bbf0-9133c05a74f7", importe: 2169.83, tipo: "ingreso", categoria_id: "rest" }),
      mov({ id: "df8eba8a-4ca0-4387-abe9-6a95e859580c", tipo: "traspaso", categoria_id: null, importe: -0.1 }),
    ];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filasExportacion(movs, categorias)), "Movimientos");
    const buffer = XLSX.write(libro, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const r = compararExcel(parseXLSX(buffer), movs, categorias);
    expect(r).toMatchObject({ cambios: [], rechazados: [], ignorados: [], sinCambios: 3, error: null });
  });
});
