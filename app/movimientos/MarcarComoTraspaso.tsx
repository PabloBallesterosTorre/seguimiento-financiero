"use client";

import { useState } from "react";

type CandidatoTraspasoDisplay = {
  id: string;
  label: string;
};

type CuentaDisplay = { id: string; label: string };

type Resultado = { ok: boolean; error?: string } | void;

// Glosario: marcar un movimiento como traspaso exige elegir la otra cuenta, y solo se puede
// con cuentas de la misma propiedad. Se ofrece elegir el movimiento concreto (si hay
// candidatos) o solo la cuenta (y se busca la otra pata en ella).
export function MarcarComoTraspaso({
  movimientoId,
  candidatos,
  cuentas = [],
  action,
  actionCuenta,
}: {
  movimientoId: string;
  candidatos: CandidatoTraspasoDisplay[];
  cuentas?: CuentaDisplay[];
  action: (formData: FormData) => Promise<Resultado> | Resultado;
  actionCuenta?: (formData: FormData) => Promise<Resultado> | Resultado;
}) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (candidatos.length === 0 && (!actionCuenta || cuentas.length === 0)) return null;

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="mt-0.5 block text-xs text-faint hover:text-accent hover:underline"
      >
        ¿Es un traspaso?
      </button>
    );
  }

  const usarCandidatos = candidatos.length > 0;

  return (
    <div>
      <form
        action={async (fd) => {
          const r = usarCandidatos ? await action(fd) : await actionCuenta!(fd);
          if (r && !r.ok) setError(r.error ?? "No se pudo marcar como traspaso.");
          else {
            setError(null);
            setAbierto(false);
          }
        }}
        className="mt-1 flex items-center gap-1"
      >
        <input type="hidden" name="movimiento_id" value={movimientoId} />
        {usarCandidatos ? (
          <select
            name="movimiento_contraparte_id"
            defaultValue=""
            required
            className="rounded-btn border border-border-strong px-1 py-0.5 text-xs"
          >
            <option value="" disabled>
              Vincular con…
            </option>
            {candidatos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        ) : (
          <select name="cuenta_id" defaultValue="" required className="rounded-btn border border-border-strong px-1 py-0.5 text-xs">
            <option value="" disabled>
              Otra cuenta…
            </option>
            {cuentas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        )}
        <button type="submit" className="text-xs font-semibold text-accent hover:underline">
          Vincular
        </button>
        <button
          type="button"
          onClick={() => {
            setAbierto(false);
            setError(null);
          }}
          className="text-xs text-faint hover:text-danger"
        >
          Cancelar
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-1 max-w-xs text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
