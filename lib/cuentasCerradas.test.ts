import { describe, expect, it } from "vitest";
import {
  clasificarFecha,
  cuentaVisibleEnSelector,
  fechaLegible,
  motivoRechazo,
  motivoRechazoCorto,
} from "./cuentasCerradas";

const abierta = { id: "a", nombre: "Personal", banco_nombre: "Ibercaja", activa: true, fechaCierre: null };
const cerrada = { id: "c", nombre: "Ahorro", banco_nombre: "Revolut", activa: false, fechaCierre: "2026-12-08" };
const sinFecha = { id: "s", nombre: "Vieja", banco_nombre: null, activa: false, fechaCierre: null };

describe("clasificarFecha", () => {
  it("una cuenta abierta lo admite todo", () => {
    expect(clasificarFecha(abierta, "2030-01-01")).toBe("abierta");
    expect(clasificarFecha(abierta, null)).toBe("abierta");
  });
  it("el mismo día del cierre y antes se admite; después no", () => {
    expect(clasificarFecha(cerrada, "2026-12-08")).toBe("antes_del_cierre");
    expect(clasificarFecha(cerrada, "2026-01-01")).toBe("antes_del_cierre");
    expect(clasificarFecha(cerrada, "2026-12-09")).toBe("despues_del_cierre");
  });
  it("sin fecha cuenta como posterior al cierre", () => {
    expect(clasificarFecha(cerrada, "")).toBe("despues_del_cierre");
    expect(clasificarFecha(cerrada, undefined)).toBe("despues_del_cierre");
  });
  it("cerrada sin cierre registrado: no se inventa la fecha", () => {
    expect(clasificarFecha(sinFecha, "2000-01-01")).toBe("cierre_desconocido");
  });
});

describe("cuentaVisibleEnSelector", () => {
  it("las abiertas siempre", () => {
    expect(cuentaVisibleEnSelector(abierta)).toBe(true);
  });
  it("una cerrada solo con fecha igual o anterior al cierre", () => {
    expect(cuentaVisibleEnSelector(cerrada)).toBe(false);
    expect(cuentaVisibleEnSelector(cerrada, { fecha: "" })).toBe(false);
    expect(cuentaVisibleEnSelector(cerrada, { fecha: "2026-12-08" })).toBe(true);
    expect(cuentaVisibleEnSelector(cerrada, { fecha: "2026-12-09" })).toBe(false);
    expect(cuentaVisibleEnSelector(sinFecha, { fecha: "2000-01-01" })).toBe(false);
  });
  it("la ya elegida se mantiene para no perder el dato", () => {
    expect(cuentaVisibleEnSelector(cerrada, { seleccionada: "c" })).toBe(true);
  });
});

describe("mensajes", () => {
  it("fechaLegible", () => {
    expect(fechaLegible("2026-12-08")).toBe("08/12/2026");
  });
  it("motivoRechazo", () => {
    expect(motivoRechazo(abierta, "2030-01-01", "movimientos")).toBeNull();
    expect(motivoRechazo(cerrada, "2026-12-01", "movimientos")).toBeNull();
    expect(motivoRechazo(cerrada, "2026-12-10", "traspasos")).toBe(
      "La cuenta Revolut — Ahorro está cerrada desde el 08/12/2026: no admite traspasos con fecha posterior al cierre. Si es correcto, reábrela."
    );
    expect(motivoRechazo(sinFecha, "2026-12-01", "apuntes")).toContain("no consta su fecha de cierre");
  });
  it("motivoRechazoCorto", () => {
    expect(motivoRechazoCorto(cerrada, "2026-12-10")).toBe("cuenta cerrada: reábrela para importarlo");
    expect(motivoRechazoCorto(cerrada, "2026-12-08")).toBeNull();
  });
});
