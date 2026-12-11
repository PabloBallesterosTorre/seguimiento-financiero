import { describe, expect, it } from "vitest";
import { formatearIban, ibanValido, normalizarIban } from "./iban";

describe("ibanValido", () => {
  it("acepta IBAN correctos con y sin espacios", () => {
    expect(ibanValido("ES91 2100 0418 4502 0005 1332")).toBe(true);
    expect(ibanValido("es9121000418450200051332")).toBe(true);
    expect(ibanValido("DE89370400440532013000")).toBe(true);
    expect(ibanValido("LT12 1000 0111 0100 1000")).toBe(true);
  });

  it("rechaza un dígito mal tecleado", () => {
    expect(ibanValido("ES91 2100 0418 4502 0005 1333")).toBe(false);
  });

  it("rechaza longitudes que no son las del país", () => {
    expect(ibanValido("ES91 2100 0418 4502 0005 133")).toBe(false);
  });

  it("rechaza texto que no es un IBAN", () => {
    expect(ibanValido("")).toBe(false);
    expect(ibanValido("hola")).toBe(false);
  });
});

describe("formato", () => {
  it("normaliza y agrupa de cuatro en cuatro", () => {
    expect(normalizarIban(" es91 2100 ")).toBe("ES912100");
    expect(formatearIban("es9121000418450200051332")).toBe("ES91 2100 0418 4502 0005 1332");
  });
});
