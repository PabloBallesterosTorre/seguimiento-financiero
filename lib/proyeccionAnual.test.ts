import { describe, expect, it } from "vitest";
import { agruparPorAnios, cifrasDeHoy } from "./proyeccionAnual";
import type { Cifras, MesProyectado } from "./proyeccion";

const cifras = (liquidez: number): Cifras => ({
  liquidez,
  inversion: 10,
  activos: 0,
  deuda: 5,
  patrimonioConDeuda: liquidez + 5,
  patrimonioSinDeuda: liquidez + 10,
  ingresos: 100,
  gastos: 40,
  aportaciones: 0,
});
const mes = (m: string, l: number): MesProyectado => ({
  mes: m,
  vistas: { personal: cifras(l), conjunto: cifras(l * 2), total: cifras(l * 3) },
});

describe("agruparPorAnios", () => {
  it("agrupa por año con las cifras del último mes y conserva los meses", () => {
    const anios = agruparPorAnios([mes("2026-12", 1), mes("2027-01", 2), mes("2027-02", 3)], "conjunto");
    expect(anios.map((a) => a.etiqueta)).toEqual(["2026", "2027"]);
    expect(anios[1].liquidez).toBe(6);
    expect(anios[1].meses.map((m) => m.liquidez)).toEqual([4, 6]);
    expect(anios[0].patrimonioSinDeuda).toBe(12);
    expect(anios[1].flujoNeto).toBe(120);
    expect(anios[1].meses[0].flujoNeto).toBe(60);
  });

  it("calcula la foto de hoy por vista", () => {
    const hoy = cifrasDeHoy({
      hoy: "2026-12-14",
      cuentas: [
        { id: "p", nombre: "P", ambito: "personal", saldo: 1000, abierta: true, esRemunerada: false, tipoInteres: null, periodicidadPagoInteres: null },
        { id: "c", nombre: "C", ambito: "conjunto", saldo: 500, abierta: true, esRemunerada: false, tipoInteres: null, periodicidadPagoInteres: null },
      ],
      movimientos: [],
      categorias: [],
      deudas: [
        { id: "d", nombre: "D", ambito: "personal", cuentaId: "p", capitalPendiente: 300, cuota: 10, tipoInteres: 0, periodicidad: "mensual", valorResidual: 0, categoriaId: null },
      ],
      inversiones: [
        { id: "i", nombre: "I", ambito: null, cuentaId: "c", valor: 200, rentabilidadAnual: null, aportacion: null },
        { id: "j", nombre: "J", ambito: null, cuentaId: null, valor: 50, rentabilidadAnual: null, aportacion: null },
      ],
      activos: [],
      apuntes: [],
    });
    expect(hoy.personal).toMatchObject({ liquidez: 1000, inversion: 50, deuda: 300, patrimonioConDeuda: 750 });
    expect(hoy.conjunto).toMatchObject({ liquidez: 500, inversion: 200, patrimonioSinDeuda: 700 });
    expect(hoy.total.patrimonioConDeuda).toBe(1450);
  });
});
