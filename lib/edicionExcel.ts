// Exportar los movimientos a Excel y volver a subirlos para editarlos (glosario v2, mejora 7;
// decisión de Pablo, 14-12-2026).
//
// Pablo exporta, revisa el Excel fuera de la app y lo vuelve a subir. Reglas:
// - Solo se editan movimientos que YA existen, identificados por la columna ID. Una fila sin
//   ID o con un ID que no es suyo no crea nada; una fila borrada no borra nada.
// - Solo se editan tres campos: la categoría, la subcategoría y la descripción. Lo que se
//   cambie en el resto (fecha, cuenta, tipo, importe) no se aplica, y se avisa.
// - Los traspasos y los movimientos de inversión no se categorizan (glosario v1): si el
//   Excel les pone categoría, esa fila no se aplica y se dice por qué.
// - Antes de aplicar, un resumen con el valor anterior y el nuevo; al aplicar, se guarda el
//   estado anterior de cada movimiento (tabla movimientos_ediciones_excel).
//
// En la app un movimiento guarda UNA categoría (`categoria_id`), que puede ser una
// categoría madre o una subcategoría. En el Excel van en dos columnas para que se lea bien:
// "Categoría" es siempre la madre y "Subcategoría" la hija, si la hay.

export const COLUMNAS = ["ID", "Fecha", "Cuenta", "Tipo", "Importe", "Descripción", "Categoría", "Subcategoría"] as const;

export type CategoriaExcel = { id: string; nombre: string; categoria_padre_id: string | null };

export type MovimientoExcel = {
  id: string;
  fecha: string;
  cuenta: string; // "Banco — Nombre"
  tipo: string;
  importe: number;
  descripcion: string;
  categoria_id: string | null;
  subcategoria_id: string | null;
};

export type ValoresEditables = { descripcion: string; categoria_id: string | null; subcategoria_id: string | null };

export type Cambio = {
  fila: number; // número de fila en el Excel (1 = cabecera)
  id: string;
  fecha: string;
  importe: number;
  antes: ValoresEditables;
  despues: ValoresEditables;
  // Para enseñarlo: "Ocio › Restaurantes" o "Sin categoría".
  categoriaAntes: string;
  categoriaDespues: string;
};

export type Rechazo = { fila: number; id: string | null; motivo: string };
export type Ignorado = { fila: number; id: string; campos: string[] };

export type ResultadoComparacion = {
  cambios: Cambio[];
  rechazados: Rechazo[];
  // Filas que sí se aplican (o no cambian nada editable) pero traen cambios en campos que
  // no se editan desde el Excel: esos cambios no se aplican.
  ignorados: Ignorado[];
  sinCambios: number;
  error: string | null;
};

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

// "1.234,56", "-1234.56", "1234,5 €" → número. null si no se entiende.
export function leerImporte(texto: string): number | null {
  const limpio = texto.replace(/[€\s]/g, "");
  if (limpio === "") return null;
  const normal =
    limpio.includes(",") && limpio.includes(".")
      ? limpio.lastIndexOf(",") > limpio.lastIndexOf(".")
        ? limpio.replace(/\./g, "").replace(",", ".")
        : limpio.replace(/,/g, "")
      : limpio.replace(",", ".");
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

function nombresCategoria(
  categoriaId: string | null,
  porId: Map<string, CategoriaExcel>
): { categoria: string; subcategoria: string } {
  const c = categoriaId ? porId.get(categoriaId) : undefined;
  if (!c) return { categoria: "", subcategoria: "" };
  const padre = c.categoria_padre_id ? porId.get(c.categoria_padre_id) : undefined;
  return padre ? { categoria: padre.nombre, subcategoria: c.nombre } : { categoria: c.nombre, subcategoria: "" };
}

// La categoría que se ve: la subcategoría guardada aparte si la hay, si no la categoría.
const categoriaEfectiva = (m: Pick<MovimientoExcel, "categoria_id" | "subcategoria_id">) =>
  m.subcategoria_id ?? m.categoria_id;

export function etiquetaCategoria(categoriaId: string | null, porId: Map<string, CategoriaExcel>): string {
  const { categoria, subcategoria } = nombresCategoria(categoriaId, porId);
  if (!categoria) return "Sin categoría";
  return subcategoria ? `${categoria} › ${subcategoria}` : categoria;
}

export function filasExportacion(movimientos: MovimientoExcel[], categorias: CategoriaExcel[]): (string | number)[][] {
  const porId = new Map(categorias.map((c) => [c.id, c]));
  return [
    [...COLUMNAS],
    ...movimientos.map((m) => {
      const { categoria, subcategoria } = nombresCategoria(categoriaEfectiva(m), porId);
      return [m.id, m.fecha, m.cuenta, m.tipo, m.importe, m.descripcion, categoria, subcategoria];
    }),
  ];
}

// Compara lo subido con lo que hay. `filas` es la hoja entera (cabecera incluida), como la
// devuelve parseXLSX; `movimientos`, los del usuario cuyos ID aparecen en ella.
export function compararExcel(
  filas: string[][],
  movimientos: MovimientoExcel[],
  categorias: CategoriaExcel[]
): ResultadoComparacion {
  const vacio = (error: string): ResultadoComparacion => ({ cambios: [], rechazados: [], ignorados: [], sinCambios: 0, error });
  if (filas.length === 0) return vacio("El archivo está vacío.");

  const cabecera = filas[0].map(normalizar);
  const col = (nombre: string) => cabecera.indexOf(normalizar(nombre));
  const iId = col("ID");
  const iDescripcion = col("Descripción");
  const iCategoria = col("Categoría");
  const iSubcategoria = col("Subcategoría");
  if (iId < 0 || iDescripcion < 0 || iCategoria < 0 || iSubcategoria < 0) {
    return vacio(
      "No encuentro las columnas ID, Descripción, Categoría y Subcategoría en la primera fila. Sube el Excel tal como se exportó, sin cambiar la cabecera."
    );
  }
  const iFecha = col("Fecha");
  const iCuenta = col("Cuenta");
  const iTipo = col("Tipo");
  const iImporte = col("Importe");

  const porId = new Map(categorias.map((c) => [c.id, c]));
  const madres = new Map<string, CategoriaExcel>();
  const hijas = new Map<string, CategoriaExcel>(); // "idMadre:nombre"
  for (const c of categorias) {
    if (c.categoria_padre_id) hijas.set(`${c.categoria_padre_id}:${normalizar(c.nombre)}`, c);
    else madres.set(normalizar(c.nombre), c);
  }
  const movimientoPorId = new Map(movimientos.map((m) => [m.id, m]));

  const resultado: ResultadoComparacion = { cambios: [], rechazados: [], ignorados: [], sinCambios: 0, error: null };
  const vistos = new Set<string>();

  filas.slice(1).forEach((f, k) => {
    const fila = k + 2;
    const celda = (i: number) => (i >= 0 ? String(f[i] ?? "").trim() : "");
    const id = celda(iId);
    if (!id) {
      resultado.rechazados.push({ fila, id: null, motivo: "Sin ID: desde el Excel no se crean movimientos." });
      return;
    }
    const m = movimientoPorId.get(id);
    if (!m) {
      resultado.rechazados.push({ fila, id, motivo: "No hay ningún movimiento tuyo con este ID (desde el Excel no se crean movimientos)." });
      return;
    }
    if (vistos.has(id)) {
      resultado.rechazados.push({ fila, id, motivo: "El ID está repetido en el Excel: solo se aplica la primera fila." });
      return;
    }
    vistos.add(id);

    // Campos que no se editan: si cambian, se avisa y no se aplican.
    const campos: string[] = [];
    if (iFecha >= 0 && celda(iFecha) && celda(iFecha) !== m.fecha) campos.push("fecha");
    if (iCuenta >= 0 && celda(iCuenta) && celda(iCuenta) !== m.cuenta) campos.push("cuenta");
    if (iTipo >= 0 && celda(iTipo) && normalizar(celda(iTipo)) !== normalizar(m.tipo)) campos.push("tipo");
    if (iImporte >= 0 && celda(iImporte)) {
      const importe = leerImporte(celda(iImporte));
      if (importe === null || Math.abs(importe - m.importe) > 0.005) campos.push("importe");
    }
    if (campos.length > 0) resultado.ignorados.push({ fila, id, campos });

    // Categoría nueva.
    const nombreCategoria = celda(iCategoria);
    const nombreSubcategoria = celda(iSubcategoria);
    let nuevaCategoria: string | null = null;
    if (nombreCategoria) {
      const madre = madres.get(normalizar(nombreCategoria));
      if (!madre) {
        resultado.rechazados.push({ fila, id, motivo: `La categoría «${nombreCategoria}» no existe.` });
        return;
      }
      if (nombreSubcategoria) {
        const hija = hijas.get(`${madre.id}:${normalizar(nombreSubcategoria)}`);
        if (!hija) {
          resultado.rechazados.push({
            fila,
            id,
            motivo: `«${nombreSubcategoria}» no es una subcategoría de «${madre.nombre}».`,
          });
          return;
        }
        nuevaCategoria = hija.id;
      } else {
        nuevaCategoria = madre.id;
      }
    } else if (nombreSubcategoria) {
      resultado.rechazados.push({ fila, id, motivo: "Hay subcategoría pero falta la categoría." });
      return;
    }

    const anterior = categoriaEfectiva(m);
    const cambiaCategoria = nuevaCategoria !== anterior;
    if (cambiaCategoria && nuevaCategoria && (m.tipo === "traspaso" || m.tipo === "inversion")) {
      resultado.rechazados.push({
        fila,
        id,
        motivo:
          m.tipo === "traspaso"
            ? "Es un traspaso: los traspasos no llevan categoría."
            : "Es un movimiento de inversión (aportación o rescate): no lleva categoría.",
      });
      return;
    }

    const descripcion = celda(iDescripcion);
    if (!descripcion) {
      resultado.rechazados.push({ fila, id, motivo: "La descripción no puede quedar vacía." });
      return;
    }
    const cambiaDescripcion = descripcion !== m.descripcion;

    if (!cambiaCategoria && !cambiaDescripcion) {
      resultado.sinCambios++;
      return;
    }

    const antes: ValoresEditables = { descripcion: m.descripcion, categoria_id: m.categoria_id, subcategoria_id: m.subcategoria_id };
    const despues: ValoresEditables = cambiaCategoria
      ? // La categoría elegida va en `categoria_id`, como en el resto de la app.
        { descripcion, categoria_id: nuevaCategoria, subcategoria_id: null }
      : { descripcion, categoria_id: m.categoria_id, subcategoria_id: m.subcategoria_id };
    resultado.cambios.push({
      fila,
      id,
      fecha: m.fecha,
      importe: m.importe,
      antes,
      despues,
      categoriaAntes: etiquetaCategoria(anterior, porId),
      categoriaDespues: etiquetaCategoria(categoriaEfectiva(despues), porId),
    });
  });

  return resultado;
}
