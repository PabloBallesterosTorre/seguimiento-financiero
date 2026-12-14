import { describe, expect, it } from "vitest";
import { resumenApartadosHome, type Apartado, type RepartoApartados } from "./reparto";

// El reparto de Pablo (Configuración → Reparto, 14-12-2026).
const apartados: (Apartado & { id: string })[] = [
  { id: "nec", nombre: "Necesario", porcentaje: 55, tipo: "gasto" },
  { id: "cap", nombre: "Caprichos", porcentaje: 5, tipo: "gasto" },
  { id: "aho", nombre: "Ahorro", porcentaje: 13.5, tipo: "ahorro" },
  { id: "inv", nombre: "Inversion", porcentaje: 14, tipo: "inversion" },
  { id: "oci", nombre: "Ocio y demás", porcentaje: 12.5, tipo: "gasto" },
];

const reparto = (ingresos: number, p: Record<string, number>): RepartoApartados => {
  const gastado = Object.entries(p).filter(([k]) => k !== "aho").reduce((s, [, v]) => s + v, 0);
  return { ingresos, porApartado: { ...p, aho: ingresos - gastado }, sinApartado: 0, ahorro: ingresos - gastado };
};

describe("resumenApartadosHome", () => {
  // Diciembre de 2026 con los datos reales: 6.771,20 € entrados.
  const hoy = reparto(6771.2, { nec: 2332.56, cap: 346.56, inv: 250, oci: 0 });
  const cierre = reparto(6771.2, { nec: 2751.42, cap: 414.55, inv: 500, oci: 0 });
  const r = resumenApartadosHome(apartados, hoy, cierre);

  it("en gasto, lo que sobra hasta el tope; en ahorro e inversión, lo que falta por aportar", () => {
    const linea = (id: string) => r.lineas.find((l) => l.id === id)!;
    expect(linea("nec")).toMatchObject({ objetivo: 3724.16, diferencia: 1391.6, estado: "sobra" });
    expect(linea("cap")).toMatchObject({ objetivo: 338.56, diferencia: -8, estado: "pasado" });
    expect(linea("inv")).toMatchObject({ objetivo: 947.97, diferencia: -697.97, estado: "pendiente" });
    expect(linea("aho")).toMatchObject({ objetivo: 914.11, estado: "sobra" });
  });

  it("puedes gastar: lo libre de ocio y caprichos, sin pasar del margen tras ahorro e inversión", () => {
    // Libre: ocio 846,40 − 0 + caprichos 338,56 − 414,55 = 770,41.
    expect(r.libre).toBe(770.41);
    // Margen: ahorro al cierre 3.105,23 − objetivo 914,11 − inversión que falta 447,97.
    expect(r.margen).toBe(1743.15);
    expect(r.puedesGastar).toBe(770.41);
  });

  it("nunca es negativo", () => {
    const apretado = reparto(1000, { nec: 900, cap: 50, inv: 0, oci: 100 });
    expect(resumenApartadosHome(apartados, apretado, apretado).puedesGastar).toBe(0);
  });
});
