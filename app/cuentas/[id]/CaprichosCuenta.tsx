"use client";

import { useState } from "react";
import { btnPrimaryClass, btnSecondaryClass } from "@/components/formStyles";

// Glosario v2, mejora 5: selector de cuenta de "caprichos". Marcar no tiene condiciones
// (salvo estar abierta); desmarcar avisa siempre de que ese dinero deja de contar.
export function CaprichosCuenta({
  id,
  esCaprichos,
  abierta,
  action,
}: {
  id: string;
  esCaprichos: boolean;
  abierta: boolean;
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (valor: boolean) => {
    const fd = new FormData();
    fd.set("id", id);
    fd.set("es_caprichos", String(valor));
    const r = await action(fd);
    setConfirmando(false);
    setError(r.ok ? null : r.error ?? "No se ha podido cambiar.");
  };

  return (
    <div className="space-y-3">
      {esCaprichos ? (
        confirmando ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[13px] text-ink-secondary">
              Si la desmarcas, su dinero dejará de contar para caprichos: el fondo de tus metas de compra bajará en su
              saldo y sus traspasos dejarán de contar para el objetivo. ¿La desmarcas?
            </span>
            <button type="button" onClick={() => enviar(false)} className={btnPrimaryClass}>
              Sí, desmarcar
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className={btnSecondaryClass}>
              Cancelar
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)} className={btnSecondaryClass}>
            Dejar de usarla para caprichos
          </button>
        )
      ) : abierta ? (
        <button type="button" onClick={() => enviar(true)} className={btnSecondaryClass}>
          Marcar como cuenta de caprichos
        </button>
      ) : (
        <p className="text-[13px] text-ink-tertiary">La cuenta está cerrada: no se puede marcar.</p>
      )}
      {error && (
        <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
