"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { btnPrimaryClass, btnSecondaryClass, cardClass, inputClass, labelClass } from "@/components/formStyles";
import { formatMoneda } from "@/lib/formato";
import {
  proponerApartado,
  REPARTO_POR_DEFECTO,
  sumaPorcentajes,
  TIPOS_APARTADO,
  validarApartados,
  type Apartado,
  type CategoriaReparto,
  type TipoApartado,
} from "@/lib/reparto";

type Resultado = { ok: boolean; error?: string };

const DESCRIPCION_TIPO: Record<TipoApartado, string> = {
  gasto: "Lo que se gasta. Cada categoría de gasto va a uno.",
  metas: "El dinero de las metas de compra: se mide con lo que traspasas a tus cuentas de caprichos.",
  ahorro: "Lo que queda. No lleva categorías.",
  inversion: "Aportaciones a inversión (suman) y rescates (restan).",
};

// Glosario v2, mejora 5: el reparto de los ingresos por porcentajes. Sustituye a la pestaña
// del objetivo de ahorro fijo: el objetivo de ahorro pasa a ser el porcentaje de ahorro.
export function RepartoConfig({
  apartadosGuardados,
  categorias,
  objetivoFijoAnterior,
  moneda,
  guardarReparto,
  guardarAsignacion,
}: {
  apartadosGuardados: (Apartado & { id: string })[];
  categorias: CategoriaReparto[];
  objetivoFijoAnterior: number | null;
  moneda: string;
  guardarReparto: (apartados: Apartado[]) => Promise<Resultado>;
  guardarAsignacion: (asignaciones: { categoriaId: string; apartadoId: string | null }[]) => Promise<Resultado>;
}) {
  const router = useRouter();
  const configurado = apartadosGuardados.length > 0;
  const [filas, setFilas] = useState<Apartado[]>(configurado ? apartadosGuardados : REPARTO_POR_DEFECTO);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const suma = sumaPorcentajes(filas);

  const cambiar = (i: number, cambio: Partial<Apartado>) =>
    setFilas((prev) => prev.map((f, j) => (j === i ? { ...f, ...cambio } : f)));

  async function guardar() {
    const motivo = validarApartados(filas);
    if (motivo) {
      setError(motivo);
      return;
    }
    setGuardando(true);
    const r = await guardarReparto(filas);
    setGuardando(false);
    if (!r.ok) {
      setError(r.error ?? "No se ha podido guardar el reparto.");
      return;
    }
    setError(null);
    setGuardado("Reparto guardado. Cuenta desde hoy; lo anterior no se recalcula.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className={`${cardClass} max-w-3xl space-y-5`}>
        <div>
          <h2 className="font-sora text-base font-semibold text-ink">Reparto de los ingresos</h2>
          <p className="mt-1.5 text-[13px] text-ink-secondary">
            Qué parte de lo que entra va a cada apartado. Los porcentajes son el objetivo, tienen que sumar 100 % y se
            comparan con lo real de cada mes. Cuenta desde que lo guardas; si lo cambias, desde ese momento.
          </p>
          {!configurado && (
            <p className="mt-3 rounded-btn border border-forecast/40 bg-forecast/10 px-3 py-2 text-[13px] text-ink">
              Todavía no has guardado tu reparto. Te propongo el 50/30/20 que la app usaba por defecto: ajústalo (por
              ejemplo, añade un apartado de metas de compra y otro de inversión) y guárdalo.
            </p>
          )}
          {objetivoFijoAnterior !== null && (
            <p className="mt-3 text-xs text-ink-tertiary">
              El objetivo de ahorro ya no es un importe fijo (tenías {formatMoneda(objetivoFijoAnterior, moneda)} al mes):
              ahora es el porcentaje del apartado de ahorro sobre los ingresos de cada mes, por separado en lo personal
              y en lo conjunto.
            </p>
          )}
        </div>

        <div className="space-y-3">
          {filas.map((f, i) => (
            <div key={f.id ?? `nuevo-${i}`} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px_170px_auto] sm:items-end">
              <div>
                {i === 0 && <label className={labelClass}>Apartado</label>}
                <input
                  value={f.nombre}
                  onChange={(e) => cambiar(i, { nombre: e.target.value })}
                  className={inputClass}
                  aria-label="Nombre del apartado"
                />
              </div>
              <div>
                {i === 0 && <label className={labelClass}>Porcentaje</label>}
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={Number.isFinite(f.porcentaje) ? f.porcentaje : ""}
                  onChange={(e) => cambiar(i, { porcentaje: e.target.value === "" ? NaN : Number(e.target.value) })}
                  className={inputClass}
                  aria-label="Porcentaje"
                />
              </div>
              <div>
                {i === 0 && <label className={labelClass}>Tipo</label>}
                <select
                  value={f.tipo}
                  onChange={(e) => cambiar(i, { tipo: e.target.value as TipoApartado })}
                  className={inputClass}
                  aria-label="Tipo"
                  title={DESCRIPCION_TIPO[f.tipo]}
                >
                  {TIPOS_APARTADO.map((t) => (
                    <option key={t.valor} value={t.valor}>
                      {t.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setFilas((prev) => prev.filter((_, j) => j !== i))}
                className="py-2.5 text-[13px] font-semibold text-faint hover:text-danger"
              >
                Quitar
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setFilas((prev) => [...prev, { nombre: "", porcentaje: 0, tipo: "gasto" }])}
            className={btnSecondaryClass}
          >
            + Añadir apartado
          </button>
          <span className={`text-sm font-semibold tabular-nums ${Math.abs(suma - 100) < 0.001 ? "text-success" : "text-danger"}`}>
            Suma: {suma} %
          </span>
        </div>

        <ul className="space-y-1 text-xs text-ink-tertiary">
          {TIPOS_APARTADO.map((t) => (
            <li key={t.valor}>
              <span className="font-semibold text-ink-secondary">{t.etiqueta}:</span> {DESCRIPCION_TIPO[t.valor]}
              {t.valor !== "gasto" ? " Como mucho uno." : ""}
            </li>
          ))}
        </ul>

        {error && (
          <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
            {error}
          </p>
        )}
        {guardado && !error && <p className="text-[13px] font-semibold text-success">{guardado}</p>}
        <button type="button" onClick={guardar} disabled={guardando} className={btnPrimaryClass}>
          {guardando ? "Guardando…" : "Guardar reparto"}
        </button>
      </div>

      {configurado && (
        <AsignacionCategorias
          // Se rehace con los datos guardados: nunca se queda con ids de apartados que ya no existen.
          key={categorias.map((c) => `${c.id}:${c.apartado_id ?? ""}`).join("|")}
          apartados={apartadosGuardados}
          categorias={categorias}
          guardarAsignacion={guardarAsignacion}
        />
      )}
    </div>
  );
}

// Apartado de cada categoría. La app propone uno a las que no tienen (criterio en
// lib/reparto.ts → proponerApartado) y el usuario lo revisa antes de guardarlo.
function AsignacionCategorias({
  apartados,
  categorias,
  guardarAsignacion,
}: {
  apartados: (Apartado & { id: string })[];
  categorias: CategoriaReparto[];
  guardarAsignacion: (asignaciones: { categoriaId: string; apartadoId: string | null }[]) => Promise<Resultado>;
}) {
  const router = useRouter();
  const porId = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);
  const elegibles = apartados.filter((a) => a.tipo === "gasto" || a.tipo === "inversion");
  const idsValidos = new Set(elegibles.map((a) => a.id));

  // Orden jerárquico: cada madre seguida de sus hijas.
  const ordenadas = useMemo(() => {
    const madres = categorias.filter((c) => !c.categoria_padre_id);
    return madres.flatMap((m) => [m, ...categorias.filter((c) => c.categoria_padre_id === m.id)]);
  }, [categorias]);

  const esIngreso = (c: CategoriaReparto) => (c.bloque ?? (c.categoria_padre_id ? porId.get(c.categoria_padre_id)?.bloque : null)) === "ingreso";

  // Valor inicial: el guardado, o la propuesta si no tiene. Una hija sin bloque propio ni
  // marca de inversión hereda de su madre (valor vacío).
  const inicial = useMemo(() => {
    const m: Record<string, string> = {};
    for (const c of categorias) {
      if (c.apartado_id && idsValidos.has(c.apartado_id)) m[c.id] = c.apartado_id;
      else {
        const padre = c.categoria_padre_id ? porId.get(c.categoria_padre_id) : undefined;
        const heredaria = padre && !c.bloque && !c.es_categoria_inversion;
        m[c.id] = heredaria ? "" : proponerApartado(c, padre, elegibles) ?? "";
      }
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categorias, apartados]);
  const [valores, setValores] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const propuestas = categorias.filter((c) => (c.apartado_id ?? "") !== (valores[c.id] ?? "")).length;
  const nombreApartado = (id: string | null | undefined) => apartados.find((a) => a.id === id)?.nombre ?? null;

  async function guardar() {
    setGuardando(true);
    const r = await guardarAsignacion(
      categorias
        .filter((c) => (c.apartado_id ?? "") !== (valores[c.id] ?? ""))
        .map((c) => ({ categoriaId: c.id, apartadoId: valores[c.id] || null }))
    );
    setGuardando(false);
    if (!r.ok) {
      setError(r.error ?? "No se ha podido guardar.");
      return;
    }
    setError(null);
    setHecho(true);
    router.refresh();
  }

  return (
    <div className={`${cardClass} max-w-3xl space-y-4`}>
      <div>
        <h2 className="font-sora text-base font-semibold text-ink">Apartado de cada categoría</h2>
        <p className="mt-1.5 text-[13px] text-ink-secondary">
          Con esto se compara lo real con los porcentajes. Las que no tenían apartado llevan una propuesta (marcada):
          las de inversión van al apartado de inversión; las de «necesario» y «caprichos» de la regla 50/30/20, al
          apartado de gasto cuyo nombre lo recuerde (o al primero de gasto); las de ingreso no llevan apartado porque
          normalmente son la base. Cada categoría se netea en el mes: si su neto sale positivo cuenta como ingreso, y si
          sale negativo, como gasto de su apartado. Revísala y guárdala: hasta entonces no se aplica nada.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-ink-tertiary">
              <th className="py-2 pr-3 font-semibold">Categoría</th>
              <th className="py-2 font-semibold">Apartado</th>
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((c) => {
              const cambiado = (c.apartado_id ?? "") !== (valores[c.id] ?? "");
              const padre = c.categoria_padre_id ? porId.get(c.categoria_padre_id) : undefined;
              return (
                <tr key={c.id} className="border-t border-border">
                  <td className={`py-2 pr-3 ${padre ? "pl-4 text-ink-secondary" : "text-ink"}`}>
                    {padre ? "— " : ""}
                    {c.nombre}
                  </td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                        <select
                          value={valores[c.id] ?? ""}
                          onChange={(e) => setValores((v) => ({ ...v, [c.id]: e.target.value }))}
                          className={`${inputClass} !w-auto !py-1.5 text-[13px]`}
                        >
                          <option value="">
                            {padre ? `Como su madre${nombreApartado(valores[padre.id]) ? ` (${nombreApartado(valores[padre.id])})` : ""}` : "Sin apartado"}
                          </option>
                          {elegibles.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.nombre}
                            </option>
                          ))}
                        </select>
                        {esIngreso(c) && !valores[c.id] && (
                          <span className="text-[11px] text-ink-tertiary">Ingreso: solo cuenta como gasto si su neto del mes sale negativo</span>
                        )}
                        {cambiado && (
                          <span className="rounded-full bg-forecast/15 px-2 py-0.5 text-[11px] font-semibold text-ink">
                            {c.apartado_id ? "cambiado" : "propuesta"}
                          </span>
                        )}
                      </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {error && (
        <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
      {hecho && !error && propuestas === 0 && <p className="text-[13px] font-semibold text-success">Asignación guardada.</p>}
      <button type="button" onClick={guardar} disabled={guardando || propuestas === 0} className={btnPrimaryClass}>
        {guardando ? "Guardando…" : propuestas > 0 ? `Guardar asignación (${propuestas} cambios)` : "Sin cambios"}
      </button>
    </div>
  );
}
