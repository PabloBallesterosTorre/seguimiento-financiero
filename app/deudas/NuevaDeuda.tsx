"use client";

import { useState } from "react";
import { cuotaCubreIntereses } from "@/lib/amortizacion";
import { formatMoneda } from "@/lib/formato";
import { inputClass, labelClass, btnPrimaryClass, cardClass } from "@/components/formStyles";

export type CuentaPago = { id: string; nombre: string; banco_nombre: string | null; activa?: boolean };

export function NuevaDeuda({
  action,
  cuentas = [],
}: {
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string } | void> | void;
  cuentas?: CuentaPago[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [capital, setCapital] = useState("");
  const [cuota, setCuota] = useState("");
  const [interes, setInteres] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Aviso, no bloqueo: el usuario puede tener un caso raro (carencia, cuota que sube más
  // adelante) y no es la app quien decide. Pero si la cuota no cubre ni los intereses del
  // primer mes, casi siempre es un dígito de más en el capital.
  const capitalNum = Number(capital);
  const cuotaNum = Number(cuota);
  const revision =
    capitalNum > 0 && cuotaNum > 0
      ? cuotaCubreIntereses({ capital: capitalNum, cuota: cuotaNum, tipoInteresAnual: interes === "" ? null : Number(interes) })
      : null;
  const avisoCuota = revision !== null && !revision.cubre;

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={btnPrimaryClass}>
        + Añadir deuda
      </button>
    );
  }

  return (
    <div className={cardClass}>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-sora text-base font-semibold text-ink">Añadir deuda</h2>
        <button type="button" onClick={() => setAbierto(false)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
          Cancelar
        </button>
      </div>
      <form
        action={async (formData) => {
          const r = await action(formData);
          if (r && !r.ok) {
            setError(r.error ?? "No se ha podido guardar.");
            return;
          }
          setError(null);
          setAbierto(false);
        }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-4"
      >
        <div>
          <label className={labelClass}>Tipo</label>
          <input name="tipo" required placeholder="Hipoteca, préstamo, coche…" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Nombre</label>
          <input name="nombre" required placeholder="Hipoteca vivienda habitual" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Capital inicial</label>
          <input
            name="capital_inicial"
            type="number"
            step="0.01"
            min="0"
            required
            value={capital}
            onChange={(e) => setCapital(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Capital pendiente actual</label>
          <input
            name="capital_pendiente"
            type="number"
            step="0.01"
            min="0"
            placeholder="Igual al inicial si es nueva"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Cuota</label>
          <input
            name="cuota"
            type="number"
            step="0.01"
            min="0"
            required
            value={cuota}
            onChange={(e) => setCuota(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Tipo de interés (% anual)</label>
          <input
            name="tipo_interes"
            type="number"
            step="0.001"
            placeholder="3,1"
            value={interes}
            onChange={(e) => setInteres(e.target.value)}
            className={inputClass}
          />
          {avisoCuota && revision !== null && (
            <p className="mt-1.5 text-xs font-semibold text-forecast">
              La cuota no cubre los intereses del primer mes ({formatMoneda(revision.interesPrimerMes)}): con estos
              datos la deuda nunca se amortizaría. Revisa el capital, la cuota o el interés.
            </p>
          )}
        </div>
        <div>
          <label className={labelClass}>Cuenta de pago</label>
          <select name="cuenta_id" required={cuentas.length > 0} defaultValue="" className={inputClass}>
            <option value="" disabled>
              Elige la cuenta
            </option>
            {/* Glosario v2, mejora 2: las cuentas cerradas no salen en los selectores. */}
            {cuentas
              .filter((c) => c.activa !== false)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.banco_nombre ? `${c.banco_nombre} · ${c.nombre}` : c.nombre}
                </option>
              ))}
          </select>
          <p className="mt-1.5 text-xs text-ink-tertiary">La cuenta desde la que se pagan las cuotas; el banco sale de ella.</p>
        </div>
        <div>
          <label className={labelClass}>Propiedad</label>
          <select name="ambito" defaultValue="personal" className={inputClass}>
            <option value="personal">Personal</option>
            <option value="conjunto">Conjunta</option>
          </select>
          <p className="mt-1.5 text-xs text-ink-tertiary">
            Conjunta solo si figuráis los dos como titulares. Tiene que ser la misma que la de la cuenta de pago.
          </p>
        </div>
        <div>
          <label className={labelClass}>Modalidad</label>
          <select name="modalidad_interes" className={inputClass}>
            <option value="fijo">Fijo</option>
            <option value="variable">Variable</option>
            <option value="mixto">Mixto</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Fecha inicio</label>
          <input name="fecha_inicio" type="date" required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Fecha fin (opcional)</label>
          <input name="fecha_fin" type="date" className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Valor residual (opcional)</label>
          <input
            name="valor_residual"
            type="number"
            step="0.01"
            min="0"
            placeholder="Financiación con pago final"
            className={inputClass}
          />
        </div>
        <div className="sm:col-span-4">
          <button type="submit" className={btnPrimaryClass}>
            Añadir deuda
          </button>
        </div>
      </form>
    </div>
  );
}
