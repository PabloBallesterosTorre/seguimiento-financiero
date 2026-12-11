import { describe, expect, it } from "vitest";
import { mensajeParaUsuario } from "./errores";

describe("mensajeParaUsuario", () => {
  it("devuelve el mensaje de una regla de la base de datos (P0001)", () => {
    expect(mensajeParaUsuario({ code: "P0001", message: "La cuenta X está cerrada." })).toBe("La cuenta X está cerrada.");
  });
  it("oculta los errores internos", () => {
    expect(mensajeParaUsuario({ code: "23505", message: "duplicate key value" }, "Falló")).toBe("Falló");
    expect(mensajeParaUsuario(null)).toBe("No se ha podido guardar.");
  });
});
