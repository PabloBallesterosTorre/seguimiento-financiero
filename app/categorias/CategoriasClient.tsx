"use client";

import { Fragment, useEffect, useState } from "react";
import { CategoriaForm } from "./CategoriaForm";
import { ConfirmForm } from "@/components/ConfirmForm";
import { formatMoneda } from "@/lib/formato";
import { btnPrimaryClass, btnSecondaryClass, cardClass, tableWrapClass, rowLinkClass, rowDelClass } from "@/components/formStyles";
import type { Bloque } from "@/lib/regla503020";

type Categoria = {
  id: string;
  nombre: string;
  categoria_padre_id: string | null;
  es_categoria_inversion: boolean;
  bloque: Bloque | null;
  no_se_repite?: boolean;
  importe_fijo?: number | null;
  tipo_importe_fijo?: string | null;
  mes_importe_fijo?: number | null;
  cuenta_importe_fijo_id?: string | null;
};

const NOMBRE_BLOQUE: Record<Bloque, string> = { ingreso: "Ingreso", necesario: "Necesario", capricho: "Capricho" };
const COLOR_BLOQUE: Record<Bloque, string> = {
  ingreso: "bg-chip text-ink-secondary",
  necesario: "bg-accent-soft text-accent",
  capricho: "bg-capricho-soft text-capricho",
};

type MovimientoAsociado = {
  id: string;
  fecha: string;
  descripcion: string;
  importe: number;
  tipo: string;
  cuentas: { nombre: string; banco_nombre: string } | null;
};

function formatFecha(value: string) {
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "medium" }).format(new Date(value));
}

export function CategoriasClient({
  categorias,
  crearCategoria,
  actualizarCategoria,
  eliminarCategoria,
  crearCategoriasSugeridas,
  obtenerMovimientosDeCategoria,
  usos,
  netos = {},
  apartados = null,
  periodo = null,
  moneda = "EUR",
  cuentas = [],
}: {
  categorias: Categoria[];
  cuentas?: { id: string; label: string }[];
  usos: Record<string, number>;
  // Glosario v2, mejora 6: neto de cada categoría en el periodo en curso y su apartado del
  // reparto (null si no hay reparto configurado: entonces se ve el bloque 50/30/20).
  netos?: Record<string, number>;
  apartados?: Record<string, string> | null;
  periodo?: string | null;
  crearCategoria: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  actualizarCategoria: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  eliminarCategoria: (formData: FormData) => void;
  crearCategoriasSugeridas: () => void;
  obtenerMovimientosDeCategoria: (categoriaIds: string[]) => Promise<MovimientoAsociado[]>;
  moneda?: string;
}) {
  const [abierto, setAbierto] = useState<"nueva" | string | null>(null);
  const [movimientos, setMovimientos] = useState<MovimientoAsociado[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const normalizar = (t: string) =>
    t
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
  const termino = normalizar(busqueda.trim());

  // Al buscar se conserva la jerarquía: si coincide una subcategoría, su padre sigue
  // apareciendo para que no quede colgando sin contexto; y si coincide un padre, se ven
  // todas sus hijas.
  const coincide = (c: Categoria) => termino === "" || normalizar(c.nombre).includes(termino);
  const visibles =
    termino === ""
      ? categorias
      : categorias.filter((c) => {
          if (coincide(c)) return true;
          if (c.categoria_padre_id === null) return categorias.some((h) => h.categoria_padre_id === c.id && coincide(h));
          const padre = categorias.find((p) => p.id === c.categoria_padre_id);
          return padre ? coincide(padre) : false;
        });

  const sinUsar = categorias.filter((c) => (usos[c.id] ?? 0) === 0).length;
  const padres = visibles.filter((c) => c.categoria_padre_id === null);
  const formatEUR = (v: number) => formatMoneda(v, moneda);

  useEffect(() => {
    if (!abierto || abierto === "nueva") {
      setMovimientos(null);
      return;
    }

    const categoria = categorias.find((c) => c.id === abierto);
    if (!categoria) return;

    const esPadre = categoria.categoria_padre_id === null;
    const ids = esPadre
      ? [categoria.id, ...categorias.filter((c) => c.categoria_padre_id === categoria.id).map((c) => c.id)]
      : [categoria.id];

    setCargando(true);
    obtenerMovimientosDeCategoria(ids)
      .then(setMovimientos)
      .finally(() => setCargando(false));
  }, [abierto, categorias, obtenerMovimientosDeCategoria]);

  return (
    <div className="space-y-6">
      {abierto === "nueva" ? (
        <div className={cardClass}>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-sora text-base font-semibold text-ink">Añadir categoría</h2>
            <button type="button" onClick={() => setAbierto(null)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
              Cancelar
            </button>
          </div>
          <CategoriaForm padres={padres} cuentas={cuentas} action={crearCategoria} onCancelar={() => setAbierto(null)} />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => setAbierto("nueva")} className={btnPrimaryClass}>
            + Nueva categoría
          </button>
          {categorias.length === 0 && (
            <form action={crearCategoriasSugeridas}>
              <button type="submit" className={btnSecondaryClass}>
                Usar categorías sugeridas
              </button>
            </form>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar categoría…"
          aria-label="Buscar categoría"
          className="w-full max-w-xs rounded-btn border border-border-strong bg-field px-3 py-2 text-sm text-ink placeholder:text-faint"
        />
        <p className="text-[13px] text-ink-tertiary">
          {categorias.length} categorías · {sinUsar} sin usar
          {periodo && <> · importes netos {periodo}</>}
        </p>
      </div>

      <div className={tableWrapClass}>
        <table className="w-full text-sm">
          <tbody>
            {padres.length === 0 && busqueda !== "" && (
              <tr>
                <td className="px-5 py-6 text-center text-ink-tertiary">
                  Ninguna categoría coincide con &quot;{busqueda}&quot;.
                </td>
              </tr>
            )}
            {padres.map((cat) => {
              const subcategorias = visibles.filter((c) => c.categoria_padre_id === cat.id);
              return (
                <Fragment key={cat.id}>
                  <FilaCategoria
                    categoria={cat}
                    indentada={false}
                    abierto={abierto}
                    setAbierto={setAbierto}
                    eliminarCategoria={eliminarCategoria}
                    usos={usos[cat.id] ?? 0}
                    neto={netos[cat.id] ?? 0}
                    apartado={apartados ? apartados[cat.id] ?? null : undefined}
                    formatEUR={formatEUR}
                  />
                  {abierto === cat.id && (
                    <tr className="border-t border-border bg-page">
                      <td colSpan={3} className="px-5 py-5">
                        <DetalleCategoria
                          categoria={cat}
                          padres={padres}
                          cuentas={cuentas}
                          actualizarCategoria={actualizarCategoria}
                          onCancelar={() => setAbierto(null)}
                          movimientos={movimientos}
                          cargando={cargando}
                          formatEUR={formatEUR}
                        />
                      </td>
                    </tr>
                  )}
                  {subcategorias.map((sub) => (
                    <Fragment key={sub.id}>
                      <FilaCategoria
                        categoria={sub}
                        bloquePadre={cat.bloque}
                        indentada
                        abierto={abierto}
                        setAbierto={setAbierto}
                        eliminarCategoria={eliminarCategoria}
                        usos={usos[sub.id] ?? 0}
                        neto={netos[sub.id] ?? 0}
                        apartado={apartados ? apartados[sub.id] ?? null : undefined}
                        formatEUR={formatEUR}
                      />
                      {abierto === sub.id && (
                        <tr className="border-t border-border bg-page">
                          <td colSpan={3} className="px-5 py-5">
                            <DetalleCategoria
                              categoria={sub}
                              padres={padres}
                              cuentas={cuentas}
                              actualizarCategoria={actualizarCategoria}
                              onCancelar={() => setAbierto(null)}
                              movimientos={movimientos}
                              cargando={cargando}
                              formatEUR={formatEUR}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </Fragment>
              );
            })}
            {padres.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-ink-tertiary">
                  Todavía no hay categorías. Puedes crearlas una a una o usar &quot;Usar categorías
                  sugeridas&quot; arriba para partir de una plantilla editable.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FilaCategoria({
  categoria,
  bloquePadre = null,
  indentada,
  abierto,
  setAbierto,
  eliminarCategoria,
  usos,
  neto = 0,
  apartado,
  formatEUR,
}: {
  categoria: Categoria;
  bloquePadre?: Bloque | null;
  indentada: boolean;
  abierto: "nueva" | string | null;
  setAbierto: (v: "nueva" | string | null) => void;
  eliminarCategoria: (formData: FormData) => void;
  usos: number;
  neto?: number;
  // undefined: no hay reparto (se enseña el bloque). null: hay reparto pero sin apartado.
  apartado?: string | null;
  formatEUR: (v: number) => string;
}) {
  // Bloque con el que cuenta en la regla 50/30/20: el suyo, o el del padre si no tiene.
  const bloque = categoria.bloque ?? bloquePadre;
  const heredado = categoria.bloque === null && bloquePadre !== null;
  return (
    <tr className="border-t border-border first:border-t-0">
      <td className={`px-5 py-3.5 ${indentada ? "pl-10 text-[13px] text-ink-tertiary" : "text-sm text-ink"}`}>
        {categoria.nombre}
      </td>
      <td className="whitespace-nowrap px-5 py-3.5">
        {categoria.es_categoria_inversion ? (
          <span className="mr-2 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
            Inversión · Ahorro
          </span>
        ) : apartado !== undefined ? (
          apartado ? (
            <span className="mr-2 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              {apartado}
            </span>
          ) : (
            <span className="mr-2 rounded-full border border-border-strong px-2.5 py-0.5 text-[11px] font-semibold text-ink-tertiary">
              Sin apartado
            </span>
          )
        ) : bloque ? (
          <span
            className={`mr-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${COLOR_BLOQUE[bloque]} ${heredado ? "opacity-60" : ""}`}
            title={heredado ? "Heredado de la categoría padre" : undefined}
          >
            {NOMBRE_BLOQUE[bloque]}
            {heredado && " (heredado)"}
          </span>
        ) : (
          <span className="mr-2 rounded-full border border-border-strong px-2.5 py-0.5 text-[11px] font-semibold text-ink-tertiary">
            Sin bloque
          </span>
        )}
        {categoria.no_se_repite && (
          <span className="mr-2 rounded-full bg-chip px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
            No se repite
          </span>
        )}
        {Math.abs(neto) >= 0.005 && (
          <span
            className={`mr-2 text-[12px] font-semibold tabular-nums ${neto < 0 ? "text-ink" : "text-success"}`}
            title="Neto del periodo en curso"
          >
            {neto > 0 ? "+" : "−"}
            {formatEUR(Math.abs(neto))}
          </span>
        )}
        {usos === 0 ? (
          <span className="rounded-full bg-chip px-2.5 py-0.5 text-[11px] font-semibold text-ink-tertiary">
            Sin usar
          </span>
        ) : (
          <span className="text-[11px] tabular-nums text-ink-tertiary">
            {usos} {usos === 1 ? "movimiento" : "movimientos"}
          </span>
        )}
      </td>
      <td className="px-5 py-3.5 text-right whitespace-nowrap">
        <button
          type="button"
          onClick={() => setAbierto(abierto === categoria.id ? null : categoria.id)}
          className={`mr-3.5 ${rowLinkClass}`}
        >
          Editar
        </button>
        <ConfirmForm
          action={eliminarCategoria}
          mensaje={`¿Seguro que quieres eliminar la categoría "${categoria.nombre}"? Los movimientos que la usaban se quedarán sin categoría.`}
          className="inline"
        >
          <input type="hidden" name="id" value={categoria.id} />
          <button className={rowDelClass} type="submit">
            Eliminar
          </button>
        </ConfirmForm>
      </td>
    </tr>
  );
}

function DetalleCategoria({
  categoria,
  padres,
  cuentas,
  actualizarCategoria,
  onCancelar,
  movimientos,
  cargando,
  formatEUR,
}: {
  categoria: Categoria;
  padres: Categoria[];
  cuentas: { id: string; label: string }[];
  actualizarCategoria: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  onCancelar: () => void;
  movimientos: MovimientoAsociado[] | null;
  cargando: boolean;
  formatEUR: (v: number) => string;
}) {
  return (
    <div className="space-y-4">
      <CategoriaForm
        categoria={categoria}
        padres={padres}
        cuentas={cuentas}
        action={actualizarCategoria}
        onCancelar={onCancelar}
      />
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-tertiary">
          Movimientos asociados
          {categoria.categoria_padre_id === null && " (incluye subcategorías)"}
        </h3>
        {cargando ? (
          <p className="text-sm text-ink-tertiary">Cargando…</p>
        ) : !movimientos || movimientos.length === 0 ? (
          <p className="text-sm text-ink-tertiary">No hay movimientos en esta categoría.</p>
        ) : (
          <div className="max-h-80 overflow-y-auto rounded-btn border border-border bg-surface">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-ink-tertiary">
                <tr className="border-b border-border">
                  <th className="px-3 py-2 font-semibold">Fecha</th>
                  <th className="px-3 py-2 font-semibold">Cuenta</th>
                  <th className="px-3 py-2 font-semibold">Descripción</th>
                  <th className="px-3 py-2 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                {movimientos.map((m) => (
                  <tr key={m.id} className="border-t border-border">
                    <td className="whitespace-nowrap px-3 py-1.5 text-ink-tertiary">{formatFecha(m.fecha)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-ink-tertiary">
                      {m.cuentas ? `${m.cuentas.banco_nombre} — ${m.cuentas.nombre}` : "—"}
                    </td>
                    <td className="px-3 py-1.5 text-ink">{m.descripcion}</td>
                    <td
                      className={`whitespace-nowrap px-3 py-1.5 text-right font-semibold ${
                        Number(m.importe) < 0 ? "text-ink" : "text-success"
                      }`}
                    >
                      {formatEUR(Number(m.importe))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
