"use client";

import { useState, type ChangeEvent } from "react";
import { parseXLSX } from "@/lib/xlsx";
import type { ResultadoComparacion } from "@/lib/edicionExcel";
import { btnPrimaryClass, btnSecondaryClass } from "@/components/formStyles";
import { aplicarExcel, previsualizarExcel, type ResultadoAplicar } from "./actions";

const formatEUR = (v: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(v);
const formatFecha = (f: string) => f.split("-").reverse().join("/");

export function SubirExcel() {
  const [filas, setFilas] = useState<string[][] | null>(null);
  const [resumen, setResumen] = useState<ResultadoComparacion | null>(null);
  const [resultado, setResultado] = useState<ResultadoAplicar | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function elegir(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    setResumen(null);
    setResultado(null);
    setError(null);
    if (!archivo) return;
    if (!archivo.name.toLowerCase().endsWith(".xlsx")) {
      setError("Sube el archivo .xlsx que exportaste.");
      return;
    }
    setOcupado(true);
    try {
      // parseXLSX quita las filas vacías: si el Excel tiene filas en blanco en medio, el
      // número de fila del resumen cuenta sin ellas.
      const hoja = parseXLSX(await archivo.arrayBuffer());
      setFilas(hoja);
      setResumen(await previsualizarExcel(hoja));
    } catch (err) {
      console.error(err);
      setError("No se ha podido leer el archivo.");
    } finally {
      setOcupado(false);
    }
  }

  async function aplicar() {
    if (!filas) return;
    setOcupado(true);
    try {
      setResultado(await aplicarExcel(filas));
      setResumen(null);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="space-y-4">
      <input
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={elegir}
        disabled={ocupado}
        className="text-sm"
      />
      {ocupado && <p className="text-sm text-ink-tertiary">Procesando…</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      {resumen?.error && <p className="text-sm text-danger">{resumen.error}</p>}

      {resumen && !resumen.error && (
        <div className="space-y-4">
          <p className="text-sm text-ink">
            <strong>{resumen.cambios.length}</strong> {resumen.cambios.length === 1 ? "movimiento cambia" : "movimientos cambian"}
            {" · "}
            {resumen.sinCambios} sin cambios
            {resumen.rechazados.length > 0 && ` · ${resumen.rechazados.length} filas no se pueden aplicar`}
          </p>

          {resumen.cambios.length > 0 && (
            <div className="overflow-x-auto rounded-card border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-ink-tertiary">
                    <th className="px-3 py-2">Fila</th>
                    <th className="px-3 py-2">Fecha</th>
                    <th className="px-3 py-2 text-right">Importe</th>
                    <th className="px-3 py-2">Descripción</th>
                    <th className="px-3 py-2">Categoría</th>
                  </tr>
                </thead>
                <tbody>
                  {resumen.cambios.map((c) => (
                    <tr key={c.id} className="border-t border-border align-top">
                      <td className="px-3 py-2 text-ink-tertiary">{c.fila}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-ink-tertiary">{formatFecha(c.fecha)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatEUR(c.importe)}</td>
                      <td className="px-3 py-2">
                        {c.antes.descripcion === c.despues.descripcion ? (
                          <span className="text-ink-secondary">{c.despues.descripcion}</span>
                        ) : (
                          <>
                            <span className="text-ink-tertiary line-through">{c.antes.descripcion}</span>
                            <br />
                            <span className="font-semibold text-ink">{c.despues.descripcion}</span>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {c.categoriaAntes === c.categoriaDespues ? (
                          <span className="text-ink-secondary">{c.categoriaDespues}</span>
                        ) : (
                          <>
                            <span className="text-ink-tertiary line-through">{c.categoriaAntes}</span>
                            <br />
                            <span className="font-semibold text-ink">{c.categoriaDespues}</span>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <ListaAvisos rechazados={resumen.rechazados} ignorados={resumen.ignorados} />

          <div className="flex gap-3">
            {resumen.cambios.length > 0 && (
              <button type="button" onClick={aplicar} disabled={ocupado} className={btnPrimaryClass}>
                Aplicar {resumen.cambios.length} {resumen.cambios.length === 1 ? "cambio" : "cambios"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setResumen(null);
                setFilas(null);
              }}
              className={btnSecondaryClass}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {resultado && !resultado.ok && <p className="text-sm text-danger">{resultado.error}</p>}
      {resultado && resultado.ok && (
        <div className="space-y-3">
          <p className="text-sm text-success">
            Hecho: {resultado.aplicados} {resultado.aplicados === 1 ? "movimiento actualizado" : "movimientos actualizados"}. El
            estado anterior de cada uno queda guardado.
          </p>
          <ListaAvisos rechazados={resultado.rechazados} ignorados={resultado.ignorados} />
        </div>
      )}
    </div>
  );
}

function ListaAvisos({
  rechazados,
  ignorados,
}: {
  rechazados: ResultadoComparacion["rechazados"];
  ignorados: ResultadoComparacion["ignorados"];
}) {
  return (
    <>
      {rechazados.length > 0 && (
        <div>
          <h3 className="text-[13px] font-semibold text-danger">No se aplican ({rechazados.length})</h3>
          <ul className="mt-1 space-y-0.5 text-[13px] text-ink-secondary">
            {rechazados.map((r, i) => (
              <li key={i}>
                Fila {r.fila}: {r.motivo}
              </li>
            ))}
          </ul>
        </div>
      )}
      {ignorados.length > 0 && (
        <div>
          <h3 className="text-[13px] font-semibold text-forecast">Cambios que no se aplican ({ignorados.length})</h3>
          <p className="text-[13px] text-ink-tertiary">Desde el Excel solo se editan categoría, subcategoría y descripción.</p>
          <ul className="mt-1 space-y-0.5 text-[13px] text-ink-secondary">
            {ignorados.map((r, i) => (
              <li key={i}>
                Fila {r.fila}: se ha cambiado {r.campos.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
