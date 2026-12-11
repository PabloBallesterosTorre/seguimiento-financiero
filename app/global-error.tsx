"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/monitoring/client";

// Captura errores en el layout raíz (fuera del alcance de app/error.tsx). Sustituye
// <html>/<body> por completo, así que no puede depender de las fuentes/estilos
// normales de layout.tsx — solo estilos inline, para que funcione incluso si algo
// básico de la app se ha roto.
//
// Los colores van en variables CSS de un <style> propio (M-01): sin el script de tema de
// layout.tsx no hay clase `dark`, así que aquí se sigue directamente la preferencia del
// sistema. Mismos valores que la paleta de globals.css.
const ESTILOS = `
  :root { color-scheme: light dark; --ge-fondo: #f9f9f7; --ge-tarjeta: #ffffff; --ge-texto: #0b0b0b;
    --ge-texto2: #52514e; --ge-borde: rgba(11,11,11,0.08); --ge-boton: #0b0b0b; --ge-boton-texto: #ffffff; }
  @media (prefers-color-scheme: dark) {
    :root { --ge-fondo: #262624; --ge-tarjeta: #30302e; --ge-texto: #f5f4ef; --ge-texto2: #c2c0b6;
      --ge-borde: rgba(245,244,239,0.09); --ge-boton: #f5f4ef; --ge-boton-texto: #1f1e1d; }
  }
`;

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <html lang="es">
      <head>
        <style dangerouslySetInnerHTML={{ __html: ESTILOS }} />
      </head>
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "var(--ge-fondo)", color: "var(--ge-texto)" }}>
        <main style={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
          <div
            style={{
              width: "100%",
              maxWidth: "24rem",
              textAlign: "center",
              padding: "2rem",
              borderRadius: 12,
              border: "1px solid var(--ge-borde)",
              background: "var(--ge-tarjeta)",
              boxShadow: "0 1px 2px rgba(11,11,11,0.04)",
            }}
          >
            <h1 style={{ fontSize: "1.125rem", fontWeight: 700, margin: 0 }}>Algo ha ido muy mal</h1>
            <p style={{ fontSize: "0.8125rem", color: "var(--ge-texto2)", marginTop: 12 }}>
              La aplicación no ha podido cargar. Intenta recargar la página.
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                marginTop: 16,
                borderRadius: 8,
                background: "var(--ge-boton)",
                color: "var(--ge-boton-texto)",
                padding: "10px 18px",
                fontSize: "0.875rem",
                fontWeight: 600,
                border: "none",
                cursor: "pointer",
              }}
            >
              Reintentar
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
