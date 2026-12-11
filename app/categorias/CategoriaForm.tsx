"use client";

import { useState } from "react";
import { inputClass, labelClass, btnPrimaryClass, btnSecondaryClass } from "@/components/formStyles";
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

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

type CategoriaPadre = { id: string; nombre: string };

export function CategoriaForm({
  categoria,
  padres,
  cuentas = [],
  action,
  onCancelar,
}: {
  categoria?: Categoria;
  padres: CategoriaPadre[];
  cuentas?: { id: string; label: string }[];
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  onCancelar: () => void;
}) {
  const padresDisponibles = padres.filter((p) => p.id !== categoria?.id);
  const [conImporteFijo, setConImporteFijo] = useState(categoria?.importe_fijo != null);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      action={async (formData) => {
        const r = await action(formData);
        if (!r.ok) {
          setError(r.error ?? "No se ha podido guardar.");
          return;
        }
        setError(null);
        onCancelar();
      }}
      className="grid grid-cols-1 items-end gap-4 sm:grid-cols-4"
    >
      {categoria && <input type="hidden" name="id" value={categoria.id} />}
      <div>
        <label className={labelClass}>Nombre</label>
        <input name="nombre" required defaultValue={categoria?.nombre} className={inputClass} placeholder="Alimentación" />
      </div>
      <div>
        <label className={labelClass}>Categoría padre (opcional)</label>
        <select name="categoria_padre_id" defaultValue={categoria?.categoria_padre_id ?? ""} className={inputClass}>
          <option value="">Ninguna — categoría principal</option>
          {padresDisponibles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass}>Bloque en la regla 50/30/20</label>
        <select name="bloque" defaultValue={categoria?.bloque ?? ""} className={inputClass}>
          <option value="">Sin bloque (hereda el del padre)</option>
          <option value="ingreso">Ingreso</option>
          <option value="necesario">Necesario</option>
          <option value="capricho">Capricho</option>
        </select>
      </div>
      <div className="flex items-center pb-2.5">
        <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-[13px] text-ink-secondary">
          <input type="checkbox" name="es_categoria_inversion" defaultChecked={categoria?.es_categoria_inversion} className="h-4 w-4" />
          Es aportación a inversión
        </label>
      </div>
      <p className="text-[12px] text-ink-tertiary sm:col-span-4">
        Las aportaciones a inversión cuentan siempre como Ahorro, sea cual sea el bloque.
      </p>

      {/* Glosario v2, mejora 4: cómo entra la categoría en la previsión. */}
      <div className="space-y-3 rounded-btn border border-border bg-page p-4 sm:col-span-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">Previsión</p>
        <label className="flex cursor-pointer items-start gap-2 text-[13px] text-ink-secondary">
          <input type="checkbox" name="no_se_repite" defaultChecked={categoria?.no_se_repite ?? false} className="mt-0.5 h-4 w-4" />
          <span>
            No se repite: la previsión no la proyecta hacia el futuro (una reparación, una compra puntual…). Cada
            movimiento puede decir lo contrario desde su fila.
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-2 text-[13px] text-ink-secondary">
          <input
            type="checkbox"
            name="con_importe_fijo"
            checked={conImporteFijo}
            onChange={(e) => setConImporteFijo(e.target.checked)}
            className="mt-0.5 h-4 w-4"
          />
          <span>
            Fijar un importe (por ejemplo, el bonus): la previsión usa este importe cada año, en el mes y la cuenta
            que elijas, en lugar del histórico de la categoría.
          </span>
        </label>
        {conImporteFijo && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className={labelClass}>Importe</label>
              <input
                name="importe_fijo"
                type="number"
                step="0.01"
                min="0.01"
                required
                defaultValue={categoria?.importe_fijo ?? undefined}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Es un</label>
              <select name="tipo_importe_fijo" defaultValue={categoria?.tipo_importe_fijo ?? "ingreso"} className={inputClass}>
                <option value="ingreso">Ingreso</option>
                <option value="gasto">Gasto</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Mes</label>
              <select name="mes_importe_fijo" required defaultValue={categoria?.mes_importe_fijo ?? 4} className={inputClass}>
                {MESES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Cuenta</label>
              <select name="cuenta_importe_fijo_id" required defaultValue={categoria?.cuenta_importe_fijo_id ?? ""} className={inputClass}>
                <option value="" disabled>
                  Elige la cuenta
                </option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger sm:col-span-4">
          {error}
        </p>
      )}

      <div className="flex gap-2.5 sm:col-span-4">
        <button type="submit" className={btnPrimaryClass}>
          {categoria ? "Guardar cambios" : "Añadir categoría"}
        </button>
        <button type="button" onClick={onCancelar} className={btnSecondaryClass}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
