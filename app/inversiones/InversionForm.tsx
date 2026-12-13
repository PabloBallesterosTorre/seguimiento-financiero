"use client";

import { useState } from "react";
import { inputClass, labelClass, btnPrimaryClass, cardClass } from "@/components/formStyles";
import { formatMoneda } from "@/lib/formato";

const TIPOS_ACTIVO = ["Fondo indexado", "Acciones", "Cripto", "Cuenta", "Otro"];

export type PrevistoInversionOption = { id: string; descripcion: string; importe_estimado: number };
export type CuentaOption = { id: string; nombre: string; banco_nombre: string; ambito?: string | null; activa?: boolean };

export type InversionParaEditar = {
  id: string;
  tipo_activo: string;
  nombre: string;
  es_recurrente: boolean;
  movimiento_previsto_id: string | null;
  rentabilidad_anual_asumida: number | null;
  isin: string | null;
  cuenta_id: string | null;
  ambito?: string | null;
};

export function InversionForm({
  action,
  previstosInversion,
  cuentas,
  inversion,
  onGuardado,
}: {
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string } | void>;
  previstosInversion: PrevistoInversionOption[];
  cuentas: CuentaOption[];
  inversion?: InversionParaEditar;
  onGuardado?: () => void;
}) {
  const esNueva = !inversion;
  const tipoInicial = inversion && !TIPOS_ACTIVO.includes(inversion.tipo_activo) ? "Otro" : inversion?.tipo_activo ?? TIPOS_ACTIVO[0];
  const [tipoActivo, setTipoActivo] = useState(tipoInicial);
  const [esRecurrente, setEsRecurrente] = useState(inversion?.es_recurrente ?? false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className={cardClass}>
      <h2 className="mb-5 font-sora text-base font-semibold text-ink">
        {esNueva ? "Añadir inversión" : "Editar inversión"}
      </h2>
      <form
        action={async (formData) => {
          const r = await action(formData);
          if (r && !r.ok) {
            setError(r.error ?? "No se ha podido guardar.");
            return;
          }
          setError(null);
          onGuardado?.();
        }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-4"
      >
        {inversion && <input type="hidden" name="id" value={inversion.id} />}
        <div>
          <label className={labelClass}>Tipo de activo</label>
          <select
            name={tipoActivo === "Otro" ? undefined : "tipo_activo"}
            value={tipoActivo}
            onChange={(e) => setTipoActivo(e.target.value)}
            className={inputClass}
          >
            {TIPOS_ACTIVO.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {tipoActivo === "Otro" && (
            <input
              name="tipo_activo"
              required
              defaultValue={inversion && !TIPOS_ACTIVO.includes(inversion.tipo_activo) ? inversion.tipo_activo : ""}
              placeholder="Especifica el tipo"
              className={`${inputClass} mt-1.5`}
            />
          )}
        </div>
        <div>
          <label className={labelClass}>Nombre</label>
          <input
            name="nombre"
            required
            defaultValue={inversion?.nombre}
            placeholder="MSCI World (Vanguard)"
            className={inputClass}
          />
        </div>
        {esNueva && (
          <div>
            <label className={labelClass}>Valor actual</label>
            <input name="valor_actual" type="number" step="0.01" min="0" defaultValue={0} className={inputClass} />
            <p className="mt-1.5 text-xs text-ink-tertiary">Déjalo a 0 si vas a registrar las operaciones: el valor se calcula solo.</p>
          </div>
        )}
        <div>
          <label className={labelClass}>Rentabilidad esperada (% anual)</label>
          <input
            name="rentabilidad_anual_asumida"
            type="number"
            step="0.01"
            placeholder="6"
            defaultValue={inversion?.rentabilidad_anual_asumida ?? undefined}
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-ink-tertiary">
            La previsión la usa para calcular su valor futuro. Es un supuesto, no un dato real; sin ella, la
            inversión se queda en su valor actual.
          </p>
        </div>

        <div className="sm:col-span-2">
          <label className={labelClass}>ISIN o símbolo</label>
          <input
            name="isin"
            defaultValue={inversion?.isin ?? ""}
            placeholder="IE00B3YLTY66"
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-ink-tertiary">
            Es la clave con la que la importación reconoce esta posición en el extracto: si coincide, cada
            compra y cada venta se registran solas, con sus participaciones y su precio.
          </p>
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass}>Cuenta donde está custodiada</label>
          <select name="cuenta_id" defaultValue={inversion?.cuenta_id ?? ""} className={inputClass}>
            <option value="">Sin especificar</option>
            {/* Glosario v2, mejora 2: las cerradas no salen, salvo la ya elegida. */}
            {cuentas
              .filter((c) => c.activa !== false || c.id === inversion?.cuenta_id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.banco_nombre} — {c.nombre}
                  {c.activa === false ? " (cerrada)" : ""}
                </option>
              ))}
          </select>
          <p className="mt-1.5 text-xs text-ink-tertiary">
            El valor de la inversión no suma al saldo de la cuenta, suma aparte al patrimonio.
          </p>
        </div>
        <div>
          {/* Glosario v2, mejora 4: selector propio, que tiene que coincidir con el de su cuenta. */}
          <label className={labelClass}>Propiedad</label>
          <select name="ambito" required defaultValue={inversion?.ambito ?? ""} className={inputClass}>
            <option value="" disabled>
              Elige
            </option>
            <option value="personal">Personal</option>
            <option value="conjunto">Conjunta</option>
          </select>
          <p className="mt-1.5 text-xs text-ink-tertiary">Tiene que ser la misma que la de su cuenta.</p>
        </div>

        <div className="sm:col-span-4">
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              name="es_recurrente"
              checked={esRecurrente}
              onChange={(e) => setEsRecurrente(e.target.checked)}
              className="h-4 w-4"
            />
            <span className="text-sm text-ink">Aportación recurrente</span>
          </label>
        </div>

        {esRecurrente && (
          <div className="sm:col-span-4">
            <label className={labelClass}>Movimiento previsto vinculado</label>
            <select name="movimiento_previsto_id" defaultValue={inversion?.movimiento_previsto_id ?? ""} className={inputClass}>
              <option value="">Sin vincular todavía</option>
              {previstosInversion.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.descripcion} — {formatMoneda(p.importe_estimado)}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-ink-tertiary">
              Cada mes que llegue el movimiento real de esa previsión se conciliará con ella igual que
              cualquier otro previsto. Si todavía no existe, créala primero en{" "}
              <span className="font-semibold">Previsión → Movimientos previstos</span> (tipo gasto, categoría de
              inversión, recurrente).
            </p>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger sm:col-span-4">
            {error}
          </p>
        )}
        <div className="sm:col-span-4">
          <button type="submit" className={btnPrimaryClass}>
            {esNueva ? "Añadir inversión" : "Guardar cambios"}
          </button>
        </div>
      </form>
    </div>
  );
}
