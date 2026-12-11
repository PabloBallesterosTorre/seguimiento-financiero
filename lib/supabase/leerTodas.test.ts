import { describe, expect, it } from "vitest";
import { leerTodas } from "./leerTodas";

// Simula una consulta de Supabase que corta a 1.000 filas por petición.
function consultaFalsa(total: number) {
  const filas = Array.from({ length: total }, (_, i) => ({ id: i }));
  return () => {
    const q = {
      order: () => q,
      range: (desde: number, hasta: number) =>
        Promise.resolve({ data: filas.slice(desde, Math.min(hasta + 1, desde + 1000)), error: null }),
      then: undefined as never,
    };
    return q as unknown as PromiseLike<{ data: { id: number }[] | null; error: unknown }>;
  };
}

describe("leerTodas", () => {
  it("trae más de 1.000 filas pidiendo por páginas", async () => {
    const { data } = await leerTodas(consultaFalsa(2345));
    expect(data).toHaveLength(2345);
    expect(data[2344].id).toBe(2344);
  });
  it("con menos de una página hace una sola petición", async () => {
    expect((await leerTodas(consultaFalsa(10))).data).toHaveLength(10);
  });
  it("con exactamente 1.000 filas no se queda en bucle", async () => {
    expect((await leerTodas(consultaFalsa(1000))).data).toHaveLength(1000);
  });
});
