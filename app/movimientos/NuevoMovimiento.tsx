"use client";

import { useState } from "react";
import { MovimientoForm } from "./MovimientoForm";
import type { CategoriaJerarquica } from "@/lib/categorias";
import type { ReglaCategorizacion } from "@/lib/categorizacion";
import { btnPrimaryClass, cardClass } from "@/components/formStyles";

type Cuenta = { id: string; nombre: string; banco_nombre: string; activa?: boolean; fechaCierre?: string | null };

export function NuevoMovimiento({
  action,
  cuentas,
  categorias,
  reglas,
  hoy,
  inmuebles = [],
}: {
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string; aviso?: string }>;
  cuentas: Cuenta[];
  categorias: CategoriaJerarquica[];
  reglas: ReglaCategorizacion[];
  hoy: string;
  inmuebles?: { id: string; nombre: string }[];
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Aviso de algo guardado que merece atención (p. ej. movimiento en una cuenta cerrada,
  // anterior a su cierre). Se queda a la vista hasta que el usuario lo cierra.
  const [aviso, setAviso] = useState<string | null>(null);

  if (!abierto) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setAviso(null);
            setAbierto(true);
          }}
          className={btnPrimaryClass}
        >
          + Nuevo movimiento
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
        <h2 className="font-sora text-base font-semibold text-ink">Añadir movimiento</h2>
        <button type="button" onClick={() => setAbierto(false)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
          Cancelar
        </button>
      </div>
      <MovimientoForm
        action={async (formData) => {
          const r = await action(formData);
          if (!r.ok) {
            setError(r.error ?? "No se ha podido guardar el movimiento.");
            return;
          }
          setError(null);
          setAviso("aviso" in r && r.aviso ? r.aviso : null);
          setAbierto(false);
        }}
        cuentas={cuentas}
        categorias={categorias}
        reglas={reglas}
        hoy={hoy}
        inmuebles={inmuebles}
      />
      {error && (
        <p role="alert" className="mt-4 rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
