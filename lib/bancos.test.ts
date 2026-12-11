import { describe, expect, it } from "vitest";
import { extensionLogo, inicialBanco, ordenarBancos, validarLogo } from "./bancos";

describe("bancos", () => {
  it("ordena el catálogo por su orden y después los propios por nombre", () => {
    const r = ordenarBancos([
      { nombre: "Zeta", es_defecto: false, orden: null },
      { nombre: "BBVA", es_defecto: true, orden: 3 },
      { nombre: "Abc", es_defecto: false, orden: null },
      { nombre: "CaixaBank", es_defecto: true, orden: 1 },
    ]);
    expect(r.map((b) => b.nombre)).toEqual(["CaixaBank", "BBVA", "Abc", "Zeta"]);
  });

  it("valida el tipo y el tamaño del logo", () => {
    expect(validarLogo(null)).toBeNull();
    expect(validarLogo({ type: "image/png", size: 1000 })).toBeNull();
    expect(validarLogo({ type: "image/svg+xml", size: 1000 })).toMatch(/PNG/);
    expect(validarLogo({ type: "image/png", size: 600 * 1024 })).toMatch(/512 KB/);
  });

  it("extensión e inicial", () => {
    expect(extensionLogo("image/jpeg")).toBe("jpg");
    expect(extensionLogo("image/webp")).toBe("webp");
    expect(inicialBanco(" revolut")).toBe("R");
  });
});
