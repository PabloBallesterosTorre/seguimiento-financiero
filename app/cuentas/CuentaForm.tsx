"use client";

import { useState } from "react";
import type { BancoConLogo } from "@/lib/bancos";

type Cuenta = {
  id: string;
  banco_id?: string | null;
  banco_nombre: string;
  nombre: string;
  tipo: string;
  ambito?: string;
  saldo_actual: number;
  iban: string | null;
  sin_iban?: boolean;
  otro_propietario?: string | null;
  es_remunerada: boolean;
  tipo_interes: number | null;
  periodicidad_pago_interes: string | null;
};

const inputClass =
  "w-full rounded-btn border border-border-strong bg-field px-3 py-2.5 text-sm text-ink placeholder:text-faint";
const labelClass = "mb-1.5 block text-xs font-semibold text-ink-secondary";

export function CuentaForm({
  cuenta,
  bancos,
  bancoInicial = null,
  action,
  onCancelar,
}: {
  cuenta?: Cuenta;
  bancos: Pick<BancoConLogo, "id" | "nombre" | "es_defecto">[];
  bancoInicial?: string | null;
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string } | void>;
  onCancelar: () => void;
}) {
  const [esRemunerada, setEsRemunerada] = useState(cuenta?.es_remunerada ?? false);
  const [ambito, setAmbito] = useState(cuenta?.ambito ?? "personal");
  const [sinIban, setSinIban] = useState(cuenta?.sin_iban ?? false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      action={async (formData) => {
        // Las reglas (IBAN válido, otro propietario en las conjuntas…) se comprueban en el
        // servidor: si algo falla, el formulario se queda abierto con el motivo.
        const resultado = await action(formData);
        if (resultado && !resultado.ok) {
          setError(resultado.error ?? "No se ha podido guardar la cuenta.");
          return;
        }
        onCancelar();
      }}
      className="grid grid-cols-1 gap-4 sm:grid-cols-4"
    >
      {cuenta && <input type="hidden" name="id" value={cuenta.id} />}
      <div>
        <label className={labelClass}>Banco</label>
        {/* El banco se elige de los del apartado Bancos (glosario v2, mejora 1). Si no está,
            se crea allí. */}
        <select
          name="banco_id"
          required
          defaultValue={cuenta?.banco_id ?? bancoInicial ?? ""}
          className={inputClass}
        >
          <option value="" disabled>
            {cuenta && !cuenta.banco_id ? `Elige el banco (ahora: ${cuenta.banco_nombre})` : "Elige el banco"}
          </option>
          {bancos.some((b) => !b.es_defecto) && (
            <optgroup label="Tus bancos">
              {bancos
                .filter((b) => !b.es_defecto)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nombre}
                  </option>
                ))}
            </optgroup>
          )}
          <optgroup label="Catálogo">
            {bancos
              .filter((b) => b.es_defecto)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nombre}
                </option>
              ))}
          </optgroup>
        </select>
        <p className="mt-1.5 text-xs text-ink-tertiary">
          ¿No está? Créalo en <a href="/bancos" className="font-semibold text-accent">Bancos</a>.
        </p>
      </div>
      {/* Glosario v2, mejora 2 (decisión de Pablo, 13-12-2026): el nombre y el tipo de una
          cuenta no cambian. Se eligen al crearla y después solo se ven. La base de datos
          también lo impide. */}
      {cuenta ? (
        <>
          <div>
            <span className={labelClass}>Nombre de la cuenta</span>
            <p className="py-2.5 text-sm font-semibold text-ink">{cuenta.nombre}</p>
            <p className="text-xs text-ink-tertiary">No se puede cambiar.</p>
          </div>
          <div>
            <span className={labelClass}>Tipo</span>
            <p className="py-2.5 text-sm font-semibold text-ink">
              {cuenta.tipo === "ahorro" ? "Ahorro / remunerada" : "Corriente (a la vista)"}
            </p>
            <p className="text-xs text-ink-tertiary">No se puede cambiar.</p>
          </div>
        </>
      ) : (
        <>
          <div>
            <label className={labelClass}>Nombre de la cuenta</label>
            <input name="nombre" required className={inputClass} placeholder="Cuenta corriente" />
            <p className="mt-1.5 text-xs text-ink-tertiary">Después no se podrá cambiar.</p>
          </div>
          <div>
            <label className={labelClass}>Tipo</label>
            {/* Dos tipos y nada más (glosario, punto 7). "Conjunta" no es un tipo: de quién es
                el dinero se dice en Propiedad, que es un eje aparte (tanda 12). */}
            <select name="tipo" defaultValue="corriente" className={inputClass}>
              <option value="corriente">Corriente (a la vista)</option>
              <option value="ahorro">Ahorro / remunerada</option>
            </select>
            <p className="mt-1.5 text-xs text-ink-tertiary">Después no se podrá cambiar.</p>
          </div>
        </>
      )}
      <div>
        <label className={labelClass}>Propiedad</label>
        <select name="ambito" value={ambito} onChange={(e) => setAmbito(e.target.value)} className={inputClass}>
          <option value="personal">Personal</option>
          <option value="conjunto">Conjunta</option>
        </select>
        <p className="mt-1.5 text-xs text-ink-tertiary">
          Un traspaso solo existe entre cuentas con la misma propiedad. Entre una personal y una
          conjunta es un gasto y un ingreso.
        </p>
      </div>
      {ambito === "conjunto" && (
        <div>
          <label className={labelClass}>Otro propietario</label>
          <input
            name="otro_propietario"
            required
            defaultValue={cuenta?.otro_propietario ?? ""}
            placeholder="Nombre"
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-ink-tertiary">Una cuenta conjunta es tuya y de otra persona.</p>
        </div>
      )}
      {/* El saldo solo se fija al crear la cuenta. Al editar no se muestra a propósito:
          reescribirlo a mano lo desacopla de los movimientos sin dejar rastro, que es
          justo como se descuadró la cuenta de Trade Republic. Para corregir un saldo
          está "Recalcular saldo", que lo reconstruye desde los movimientos. */}
      {!cuenta && (
        <div>
          <label className={labelClass}>Saldo inicial</label>
          <input name="saldo_actual" type="number" step="0.01" defaultValue={0} className={inputClass} />
          <p className="mt-1.5 text-xs text-ink-tertiary">
            El saldo de la cuenta antes del primer movimiento que vayas a registrar. Si vas a importar
            el histórico completo desde que abriste la cuenta, déjalo a 0.
          </p>
        </div>
      )}
      <div className="sm:col-span-2">
        <label className={labelClass}>IBAN</label>
        <input
          name="iban"
          required={!sinIban}
          disabled={sinIban}
          defaultValue={cuenta?.iban ?? ""}
          placeholder="ES61 2085 9968 0303 3033 3263"
          className={`${inputClass} disabled:opacity-50`}
        />
        <p className="mt-1.5 text-xs text-ink-tertiary">
          Obligatorio: con él la app reconoce cuándo un movimiento va a otra de tus cuentas y te
          recomienda marcarlo como traspaso.
        </p>
        {/* Las huchas y subcuentas (las de Revolut, por ejemplo) no tienen IBAN propio: se
            marcan de forma explícita en vez de inventarles uno. */}
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
          <input
            type="checkbox"
            name="sin_iban"
            checked={sinIban}
            onChange={(e) => setSinIban(e.target.checked)}
            className="h-4 w-4"
          />
          No tiene IBAN propio (hucha o subcuenta dentro de otra cuenta)
        </label>
      </div>

      <div className="sm:col-span-4">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-secondary">
          <input
            type="checkbox"
            name="es_remunerada"
            checked={esRemunerada}
            onChange={(e) => setEsRemunerada(e.target.checked)}
            className="h-4 w-4"
          />
          Cuenta remunerada (genera intereses)
        </label>
      </div>

      {esRemunerada && (
        <>
          <div>
            <label className={labelClass}>Tipo de interés (TIN, % anual)</label>
            <input
              name="tipo_interes"
              type="number"
              step="0.001"
              required
              defaultValue={cuenta?.tipo_interes ?? undefined}
              placeholder="p. ej. 2.5"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Periodicidad de pago</label>
            <select
              name="periodicidad_pago_interes"
              required
              defaultValue={cuenta?.periodicidad_pago_interes ?? "mensual"}
              className={inputClass}
            >
              <option value="diaria">Diaria</option>
              <option value="semanal">Semanal</option>
              <option value="mensual">Mensual</option>
              <option value="trimestral">Trimestral</option>
              <option value="anual">Anual</option>
            </select>
            <p className="mt-1.5 text-xs text-ink-tertiary">
              Cuándo abona el banco los intereses. El interés se calcula mes a mes y empieza a
              producir interés cuando se abona en la cuenta.
            </p>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger sm:col-span-4">
          {error}
        </p>
      )}

      <div className="flex gap-2.5 sm:col-span-4">
        <button type="submit" className="rounded-btn bg-ink px-[18px] py-2.5 text-sm font-semibold text-on-ink hover:bg-ink/90">
          {cuenta ? "Guardar cambios" : "Añadir cuenta"}
        </button>
        <button
          type="button"
          onClick={onCancelar}
          className="rounded-btn border border-border-strong bg-surface px-[18px] py-2.5 text-sm font-semibold text-ink-secondary hover:bg-chip"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
