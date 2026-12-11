"use client";

import { useState } from "react";

type Resultado = { ok: boolean; error?: string } | void;

// Recomendación de traspaso que deja la importación cuando el IBAN de la contraparte es el
// de una cuenta propia de la misma propiedad. Solo es una recomendación: hasta que el
// usuario la acepta, el movimiento sigue pendiente de categorizar (glosario).
export function TraspasoSugerido({
  movimientoId,
  cuenta,
  aceptar,
  descartar,
}: {
  movimientoId: string;
  cuenta: string;
  aceptar: (formData: FormData) => Promise<Resultado>;
  descartar: (formData: FormData) => Promise<void> | void;
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">¿Traspaso con {cuenta}?</span>
        <form
          action={async (fd) => {
            const r = await aceptar(fd);
            setError(r && !r.ok ? r.error ?? "No se pudo aceptar." : null);
          }}
        >
          <input type="hidden" name="movimiento_id" value={movimientoId} />
          <button type="submit" className="font-semibold text-accent hover:underline">
            Aceptar
          </button>
        </form>
        <form action={descartar}>
          <input type="hidden" name="movimiento_id" value={movimientoId} />
          <button type="submit" className="text-faint hover:text-danger">
            No es traspaso
          </button>
        </form>
      </div>
      {error && (
        <p role="alert" className="mt-1 max-w-xs text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
