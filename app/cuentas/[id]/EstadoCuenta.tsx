"use client";

import { useState } from "react";
import { btnPrimaryClass, btnSecondaryClass } from "@/components/formStyles";

// Abrir o cerrar la cuenta (glosario v2, mejora 2). Solo a mano, desde aquí. Las
// condiciones para cerrar las comprueba la base de datos; si no se cumplen, se explica por
// qué y la cuenta sigue abierta.
export function EstadoCuenta({
  id,
  abierta,
  action,
}: {
  id: string;
  abierta: boolean;
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  const enviar = async (estado: "abierta" | "cerrada") => {
    const fd = new FormData();
    fd.set("id", id);
    fd.set("estado", estado);
    const r = await action(fd);
    setConfirmando(false);
    setError(r.ok ? null : r.error ?? "No se ha podido cambiar el estado.");
  };

  return (
    <div className="space-y-3">
      {abierta ? (
        confirmando ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[13px] text-ink-secondary">
              Desde hoy solo admitirá movimientos, traspasos y apuntes con fecha igual o anterior al cierre, y
              dejará de salir en los selectores. El cierre queda registrado. ¿La cierras?
            </span>
            <button type="button" onClick={() => enviar("cerrada")} className={btnPrimaryClass}>
              Sí, cerrar cuenta
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className={btnSecondaryClass}>
              Cancelar
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)} className={btnSecondaryClass}>
            Cerrar cuenta
          </button>
        )
      ) : (
        <button type="button" onClick={() => enviar("abierta")} className={btnSecondaryClass}>
          Reabrir cuenta
        </button>
      )}
      {error && (
        <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
