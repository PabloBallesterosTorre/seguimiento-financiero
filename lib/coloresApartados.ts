// Glosario v2 (15-12-2026): un color claramente distinto por apartado, el mismo en la
// leyenda, en las barras y en cualquier pantalla que muestre los apartados. Ninguno usa el
// verde ni el rojo, que en "Cómo va el mes" significan sobra y falta (mejora 6).
//   - Ahorro: turquesa. Inversión: morado (antes los dos eran verdes casi iguales).
//   - El resto (gasto y metas), por orden: azul, ámbar, gris, y dos de reserva.

const DEMAS = ["bg-accent", "bg-forecast", "bg-ink-tertiary", "bg-serie-azul", "bg-capricho"];

export function coloresApartados(apartados: { id?: string; tipo: string }[]): string[] {
  let n = 0;
  return apartados.map((a) => {
    if (a.tipo === "ahorro") return "bg-apartado-ahorro";
    if (a.tipo === "inversion") return "bg-apartado-inversion";
    return DEMAS[n++ % DEMAS.length];
  });
}
