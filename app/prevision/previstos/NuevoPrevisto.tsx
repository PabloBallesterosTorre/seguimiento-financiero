"use client";

import { useState } from "react";
import { MovimientoPrevistoForm } from "./MovimientoPrevistoForm";
import type { CategoriaJerarquica } from "@/lib/categorias";
import { btnPrimaryClass, cardClass } from "@/components/formStyles";

type Cuenta = { id: string; nombre: string; banco_nombre: string };

export function NuevoPrevisto({
  action,
  categorias,
  cuentas,
  hoy,
}: {
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  categorias: CategoriaJerarquica[];
  cuentas: Cuenta[];
  hoy: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={btnPrimaryClass}>
        + Nueva previsión
      </button>
    );
  }

  return (
    <div className={cardClass}>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-sora text-base font-semibold text-ink">Añadir previsión</h2>
        <button type="button" onClick={() => setAbierto(false)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
          Cancelar
        </button>
      </div>
      <MovimientoPrevistoForm
        action={async (formData) => {
          const r = await action(formData);
          if (!r.ok) {
            setError(r.error ?? "No se ha podido guardar.");
            return;
          }
          setError(null);
          setAbierto(false);
        }}
        categorias={categorias}
        cuentas={cuentas}
        hoy={hoy}
      />
      {error && (
        <p role="alert" className="mt-4 rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
