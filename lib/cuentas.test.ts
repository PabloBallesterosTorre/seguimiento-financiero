import { describe, expect, it } from "vitest";
import { camposPendientesCuenta, mismaPropiedad, validarCuenta, type DatosCuenta } from "./cuentas";

const base: DatosCuenta = {
  tipo: "corriente",
  ambito: "personal",
  iban: "ES9121000418450200051332",
  sin_iban: false,
  otro_propietario: null,
  es_remunerada: false,
  tipo_interes: null,
};

describe("validarCuenta", () => {
  it("acepta una cuenta personal completa", () => {
    expect(validarCuenta(base)).toBeNull();
  });

  it("exige IBAN salvo que se marque que no tiene", () => {
    expect(validarCuenta({ ...base, iban: null })).toMatch(/IBAN es obligatorio/);
    expect(validarCuenta({ ...base, iban: null, sin_iban: true })).toBeNull();
  });

  it("rechaza un IBAN mal tecleado", () => {
    expect(validarCuenta({ ...base, iban: "ES9121000418450200051333" })).toMatch(/no es válido/);
  });

  it("en una conjunta exige el otro propietario", () => {
    expect(validarCuenta({ ...base, ambito: "conjunto" })).toMatch(/otro propietario/);
    expect(validarCuenta({ ...base, ambito: "conjunto", otro_propietario: "Marta" })).toBeNull();
  });

  it("una remunerada necesita el tipo de interés", () => {
    expect(validarCuenta({ ...base, es_remunerada: true })).toMatch(/tipo de interés/);
    expect(validarCuenta({ ...base, es_remunerada: true, tipo_interes: 2.25 })).toBeNull();
  });

  it("'conjunta' ya no es un tipo de cuenta", () => {
    expect(validarCuenta({ ...base, tipo: "conjunta" })).toMatch(/corriente/);
  });
});

describe("camposPendientesCuenta", () => {
  it("lista lo que le falta a una cuenta existente sin bloquearla", () => {
    expect(camposPendientesCuenta({ ...base, iban: null, ambito: "conjunto" })).toEqual(["IBAN", "otro propietario"]);
    expect(camposPendientesCuenta(base)).toEqual([]);
  });
});

describe("mismaPropiedad", () => {
  it("personal con personal y conjunta con conjunta, sí; mezcladas, no", () => {
    expect(mismaPropiedad({ ambito: "personal" }, { ambito: "personal" })).toBe(true);
    expect(mismaPropiedad({ ambito: "conjunto" }, { ambito: "conjunto" })).toBe(true);
    expect(mismaPropiedad({ ambito: "personal" }, { ambito: "conjunto" })).toBe(false);
  });
});
