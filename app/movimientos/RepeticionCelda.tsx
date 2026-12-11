"use client";

import { useState, useTransition } from "react";

export type Repeticion = "categoria" | "no_se_repite" | "se_repite";

const OPCIONES: { valor: Repeticion; texto: string }[] = [
  { valor: "categoria", texto: "Como su categoría" },
  { valor: "no_se_repite", texto: "No se repite" },
  { valor: "se_repite", texto: "Sí se repite" },
];

// Glosario v2, mejora 4: marca del movimiento para la previsión, con tres posiciones. Lo
// normal es "como su categoría"; las otras dos son la excepción de este movimiento y mandan
// sobre la categoría. Solo cambia lo que se proyecta al futuro: el movimiento y sus
// informes pasados no se tocan.
export function RepeticionCelda({
  movimientoId,
  repeticion,
  action,
}: {
  movimientoId: string;
  repeticion: Repeticion;
  action: (movimientoId: string, repeticion: Repeticion) => Promise<void>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pendiente, startTransition] = useTransition();

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={`mt-0.5 block text-xs hover:underline ${
          repeticion === "categoria" ? "text-faint hover:text-accent" : "font-semibold text-accent"
        }`}
      >
        {repeticion === "no_se_repite"
          ? "Previsión: no se repite"
          : repeticion === "se_repite"
            ? "Previsión: sí se repite"
            : "¿Se repite en la previsión?"}
      </button>
    );
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-ink-tertiary">En la previsión:</span>
      {OPCIONES.map((o) => (
        <button
          key={o.valor}
          type="button"
          disabled={pendiente}
          onClick={() =>
            startTransition(async () => {
              await action(movimientoId, o.valor);
              setAbierto(false);
            })
          }
          className={`rounded-full px-2 py-0.5 font-semibold ${
            repeticion === o.valor ? "bg-ink text-on-ink" : "bg-chip text-ink-secondary hover:bg-border"
          }`}
        >
          {o.texto}
        </button>
      ))}
      <button type="button" onClick={() => setAbierto(false)} className="text-ink-tertiary hover:text-ink">
        Cerrar
      </button>
    </div>
  );
}
