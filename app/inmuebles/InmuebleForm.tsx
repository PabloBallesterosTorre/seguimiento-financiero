"use client";

import { useState } from "react";
import { USOS_INMUEBLE } from "@/lib/inmuebles";
import { btnPrimaryClass, btnSecondaryClass, cardClass, inputClass, labelClass } from "@/components/formStyles";

export type DeudaOption = { id: string; nombre: string };

// Lista abierta (glosario): estos son los habituales, y "Otro" cubre el resto.
export const TIPOS_ACTIVO = [
  { value: "vivienda", label: "Vivienda" },
  { value: "vehiculo", label: "Vehículo (coche, moto…)" },
  { value: "garaje", label: "Garaje / trastero" },
  { value: "local", label: "Local" },
  { value: "terreno", label: "Terreno" },
  { value: "otro", label: "Otro" },
];

export function etiquetaTipoActivo(tipo: string | null | undefined): string {
  return TIPOS_ACTIVO.find((t) => t.value === tipo)?.label ?? (tipo || "Activo");
}

export type FichaInmueble = {
  id?: string;
  nombre: string;
  uso: string;
  direccion: string | null;
  superficie_m2: number | null;
  fecha_compra: string | null;
  precio_compra: number | null;
  gastos_compra: number;
  porcentaje_propiedad: number;
  deuda_id: string | null;
  fianza: number | null;
  ambito: string;
  notas: string | null;
  tipo_activo?: string | null;
  fecha_venta?: string | null;
  precio_venta?: number | null;
  cuenta_id?: string | null;
};

export type CuentaActivoOption = { id: string; nombre: string; banco_nombre: string; ambito: string | null; activa: boolean };
type ResultadoActivo = { ok: boolean; error?: string } | void;

function ErrorActivo({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
      {error}
    </p>
  );
}

// Formulario de la ficha, compartido por el alta y la edición. El valor actual solo se pide
// en el alta: después cambia con "Registrar valoración", que guarda el historial.
function CamposFicha({
  ficha,
  deudas,
  cuentas,
  conValor,
}: {
  ficha?: FichaInmueble;
  deudas: DeudaOption[];
  cuentas: CuentaActivoOption[];
  conValor: boolean;
}) {
  const v = (n: number | null | undefined) => (n === null || n === undefined ? undefined : n);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <label className={labelClass}>Tipo de activo</label>
        <select name="tipo_activo" defaultValue={ficha?.tipo_activo ?? "vivienda"} className={inputClass}>
          {TIPOS_ACTIVO.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass}>Nombre</label>
        <input name="nombre" required defaultValue={ficha?.nombre} placeholder="Piso de la calle Mayor" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Uso</label>
        <select name="uso" defaultValue={ficha?.uso ?? "alquiler"} className={inputClass}>
          {USOS_INMUEBLE.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelClass}>Dirección</label>
        <input name="direccion" defaultValue={ficha?.direccion ?? ""} placeholder="Opcional" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Superficie (m²)</label>
        <input name="superficie_m2" type="number" step="0.01" min="0" defaultValue={v(ficha?.superficie_m2)} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Fecha de compra</label>
        <input name="fecha_compra" type="date" defaultValue={ficha?.fecha_compra ?? ""} className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Valor de adquisición</label>
        <input name="precio_compra" type="number" step="0.01" min="0" defaultValue={v(ficha?.precio_compra)} placeholder="Al 100 %" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Gastos de compra</label>
        <input name="gastos_compra" type="number" step="0.01" min="0" defaultValue={v(ficha?.gastos_compra)} placeholder="Notaría, impuestos…" className={inputClass} />
      </div>
      {conValor && (
        <div>
          <label className={labelClass}>Valor actual</label>
          <input name="valor_actual" type="number" step="0.01" min="0" placeholder="Al 100 %" className={inputClass} />
          <p className="mt-1.5 text-xs text-ink-tertiary">Lo que valdría el activo entero hoy (lo introduces tú).</p>
        </div>
      )}
      <div>
        <label className={labelClass}>Tu parte (%)</label>
        <input
          name="porcentaje_propiedad"
          type="number"
          step="0.01"
          min="0.01"
          max="100"
          defaultValue={ficha?.porcentaje_propiedad ?? 100}
          className={inputClass}
        />
        <p className="mt-1.5 text-xs text-ink-tertiary">50 si es a medias con otra persona.</p>
      </div>
      <div>
        <label className={labelClass}>Deuda vinculada</label>
        <select name="deuda_id" defaultValue={ficha?.deuda_id ?? ""} className={inputClass}>
          <option value="">Sin deuda</option>
          {deudas.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nombre}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-ink-tertiary">Hipoteca o préstamo con el que se compró. Sus cuotas cuentan solas.</p>
      </div>
      <div>
        <label className={labelClass}>Fianza cobrada</label>
        <input name="fianza" type="number" step="0.01" min="0" defaultValue={v(ficha?.fianza)} placeholder="Si está alquilado" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Propiedad</label>
        <select name="ambito" defaultValue={ficha?.ambito ?? "personal"} className={inputClass}>
          <option value="personal">Personal</option>
          <option value="conjunto">Conjunta</option>
        </select>
        <p className="mt-1.5 text-xs text-ink-tertiary">Si tiene cuenta, tiene que ser la misma propiedad que la de la cuenta.</p>
      </div>
      <div>
        {/* Glosario v2, mejora 4: el activo puede ir ligado a una cuenta (la de sus gastos e ingresos). */}
        <label className={labelClass}>Cuenta</label>
        <select name="cuenta_id" defaultValue={ficha?.cuenta_id ?? ""} className={inputClass}>
          <option value="">Sin cuenta</option>
          {cuentas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.banco_nombre} — {c.nombre}
              {c.activa ? "" : " (cerrada)"}
            </option>
          ))}
        </select>
      </div>
      {!conValor && (
        <>
          <div>
            <label className={labelClass}>Fecha de venta</label>
            <input name="fecha_venta" type="date" defaultValue={ficha?.fecha_venta ?? ""} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Precio de venta</label>
            <input name="precio_venta" type="number" step="0.01" min="0" defaultValue={v(ficha?.precio_venta)} placeholder="Importe íntegro" className={inputClass} />
            <p className="mt-1.5 text-xs text-ink-tertiary">Vendido: pasa al histórico con valor 0 y deja de sumar al patrimonio.</p>
          </div>
        </>
      )}
      <div className="sm:col-span-3">
        <label className={labelClass}>Notas</label>
        <input name="notas" defaultValue={ficha?.notas ?? ""} placeholder="Referencia catastral, inquilino, fin del contrato…" className={inputClass} />
      </div>
    </div>
  );
}

export function NuevoInmueble({
  action,
  deudas,
  cuentas,
}: {
  action: (formData: FormData) => Promise<ResultadoActivo>;
  deudas: DeudaOption[];
  cuentas: CuentaActivoOption[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={btnPrimaryClass}>
        + Nuevo activo
      </button>
    );
  }
  return (
    <form
      action={async (formData) => {
        const r = await action(formData);
        setError(r && !r.ok ? (r.error ?? "No se ha podido guardar.") : null);
      }}
      className={`${cardClass} space-y-5`}
    >
      <div className="flex items-center justify-between">
        <h2 className="font-sora text-base font-semibold text-ink">Nuevo activo</h2>
        <button type="button" onClick={() => setAbierto(false)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
          Cancelar
        </button>
      </div>
      <CamposFicha deudas={deudas} cuentas={cuentas} conValor />
      <ErrorActivo error={error} />
      <button type="submit" className={btnPrimaryClass}>
        Guardar activo
      </button>
    </form>
  );
}

export function EditarFicha({
  action,
  ficha,
  deudas,
  cuentas,
}: {
  action: (formData: FormData) => Promise<ResultadoActivo>;
  ficha: FichaInmueble;
  deudas: DeudaOption[];
  cuentas: CuentaActivoOption[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={btnSecondaryClass}>
        Editar ficha
      </button>
    );
  }
  return (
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
      className={`${cardClass} space-y-5`}
    >
      <input type="hidden" name="id" value={ficha.id} />
      <div className="flex items-center justify-between">
        <h2 className="font-sora text-base font-semibold text-ink">Editar ficha</h2>
        <button type="button" onClick={() => setAbierto(false)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
          Cancelar
        </button>
      </div>
      <CamposFicha ficha={ficha} deudas={deudas} cuentas={cuentas} conValor={false} />
      <ErrorActivo error={error} />
      <button type="submit" className={btnPrimaryClass}>
        Guardar cambios
      </button>
    </form>
  );
}
