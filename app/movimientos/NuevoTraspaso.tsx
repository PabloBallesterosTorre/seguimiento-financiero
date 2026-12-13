"use client";

import { useState } from "react";
import { cuentaVisibleEnSelector } from "@/lib/cuentasCerradas";
import { inputClass, labelClass, btnPrimaryClass, btnSecondaryClass, cardClass } from "@/components/formStyles";

import type { CategoriaJerarquica } from "@/lib/categorias";

type Cuenta = {
  id: string;
  nombre: string;
  banco_nombre: string;
  ambito?: string;
  activa?: boolean;
  fechaCierre?: string | null;
};

const etiquetaPropiedad = (c: Cuenta) => (c.ambito === "conjunto" ? "conjunta" : "personal");

export function NuevoTraspaso({
  cuentas,
  categorias,
  action,
  hoy,
}: {
  cuentas: Cuenta[];
  // Se mantiene por compatibilidad: los traspasos ya no llevan categoría (glosario).
  categorias?: CategoriaJerarquica[];
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string; aviso?: string } | void>;
  hoy: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [fecha, setFecha] = useState(hoy);
  // Glosario v2, mejora 2: una cuenta cerrada solo se ofrece si la fecha del traspaso es
  // igual o anterior a su cierre (y el traspaso se guarda con aviso de situación anómala).
  const visibles = cuentas.filter((c) =>
    cuentaVisibleEnSelector({ id: c.id, activa: c.activa !== false, fechaCierre: c.fechaCierre ?? null }, { fecha })
  );
  const etiqueta = (c: Cuenta) =>
    `${c.banco_nombre} — ${c.nombre} (${etiquetaPropiedad(c)}${c.activa === false ? ", cerrada" : ""})`;

  if (!abierto) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setAviso(null);
            setAbierto(true);
          }}
          className={btnSecondaryClass}
        >
          Nuevo traspaso
        </button>
        {aviso && (
          <p role="status" className="mt-2 basis-full rounded-btn border border-forecast/40 bg-forecast/10 px-3 py-2.5 text-[13px] text-ink">
            {aviso}{" "}
            <button type="button" onClick={() => setAviso(null)} className="ml-1 underline">
              Entendido
            </button>
          </p>
        )}
      </>
    );
  }

  return (
    <div className={cardClass}>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-sora text-base font-semibold text-ink">Nuevo traspaso entre cuentas</h2>
        <button type="button" onClick={() => setAbierto(false)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
          Cancelar
        </button>
      </div>
      <form
        action={async (formData) => {
          const r = await action(formData);
          if (r && !r.ok) {
            setError(r.error ?? "No se pudo registrar el traspaso.");
            return;
          }
          setError(null);
          setAviso(r && "aviso" in r && r.aviso ? r.aviso : null);
          setAbierto(false);
        }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-5"
      >
        <div>
          <label className={labelClass}>Fecha</label>
          <input
            name="fecha"
            type="date"
            required
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Cuenta origen</label>
          <select name="cuenta_origen_id" required className={inputClass}>
            {visibles.map((cuenta) => (
              <option key={cuenta.id} value={cuenta.id}>
                {etiqueta(cuenta)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Cuenta destino</label>
          <select name="cuenta_destino_id" required defaultValue={visibles[1]?.id ?? visibles[0]?.id} className={inputClass}>
            {visibles.map((cuenta) => (
              <option key={cuenta.id} value={cuenta.id}>
                {etiqueta(cuenta)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Importe</label>
          <input name="importe" type="number" step="0.01" min="0" required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Descripción (opcional)</label>
          <input name="descripcion" placeholder="Se autogenera si se deja vacío" className={inputClass} />
        </div>
        <p className="text-xs text-ink-tertiary sm:col-span-5">
          Un traspaso solo existe entre cuentas de la misma propiedad (personal con personal, conjunta con
          conjunta) y no lleva categoría. Entre una personal y una conjunta es un gasto en una y un ingreso
          en la otra.
        </p>
        {error && (
          <p role="alert" className="rounded-btn border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger sm:col-span-5">
            {error}
          </p>
        )}
        <div className="flex gap-2.5 sm:col-span-5">
          <button type="submit" className={btnPrimaryClass}>
            Registrar traspaso
          </button>
          <button type="button" onClick={() => setAbierto(false)} className={btnSecondaryClass}>
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
