// Supabase (PostgREST) devuelve como mucho 1.000 filas por consulta y corta en silencio.
// Con más de 1.000 movimientos, cualquier pantalla que lea "todos" se quedaba con una
// parte: la comprobación de saldos de Cuentas avisaba de descuadres falsos y Home e
// Informes sumaban de menos. Esta función repite la consulta por páginas hasta traerlo todo.
//
// `construir` tiene que devolver una consulta NUEVA en cada llamada (un constructor de
// Supabase solo se puede ejecutar una vez). Se ordena por id para que las páginas no se
// solapen ni dejen huecos.

const PAGINA = 1000;

type Respuesta<T> = { data: T[] | null; error: unknown };
type ConsultaPaginable<T> = {
  order: (columna: string, opciones?: { ascending?: boolean }) => ConsultaPaginable<T>;
  range: (desde: number, hasta: number) => PromiseLike<Respuesta<T>>;
};

export async function leerTodas<T>(
  construir: () => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<{ data: T[]; error: unknown }> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const consulta = construir() as unknown as ConsultaPaginable<T>;
    const { data, error } = await consulta.order("id", { ascending: true }).range(desde, desde + PAGINA - 1);
    if (error) return { data: filas, error };
    const pagina = data ?? [];
    filas.push(...pagina);
    if (pagina.length < PAGINA) break;
  }
  return { data: filas, error: null };
}
