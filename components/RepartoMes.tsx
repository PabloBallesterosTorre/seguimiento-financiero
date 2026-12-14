import Link from "next/link";
import { formatMoneda } from "@/lib/formato";
import type { Apartado, RepartoApartados } from "@/lib/reparto";

const COLORES = ["bg-accent", "bg-forecast", "bg-capricho", "bg-success", "bg-ink-tertiary", "bg-danger"];
const COLOR_AHORRO = "bg-success";

export type DatosRepartoMes = {
  etiquetaMes: string;
  descripcionMes?: string;
  apartados: (Apartado & { id: string })[];
  hastaHoy: RepartoApartados;
  cierre: RepartoApartados;
};

function Barra({ partes }: { partes: { clave: string; valor: number; color: string }[] }) {
  const visibles = partes.filter((p) => p.valor > 0);
  const total = visibles.reduce((s, p) => s + p.valor, 0);
  if (total <= 0) return <div className="h-9 rounded-btn bg-chip" />;
  return (
    <div className="flex h-9 overflow-hidden rounded-btn">
      {visibles.map((p) => {
        const ancho = (p.valor / total) * 100;
        return (
          <div
            key={p.clave}
            className={`${p.color} flex min-w-0 items-center justify-center text-[12px] font-semibold text-white`}
            style={{ width: `${ancho}%` }}
          >
            {ancho >= 9 ? `${Math.round(ancho)} %` : ""}
          </div>
        );
      })}
    </div>
  );
}

function Fila({ titulo, detalle, children }: { titulo: string; detalle: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[150px_1fr] sm:gap-4">
      <div>
        <p className="text-[13px] font-semibold text-ink">{titulo}</p>
        <p className="text-[11px] text-ink-tertiary">{detalle}</p>
      </div>
      {children}
    </div>
  );
}

// Glosario v2, mejora 5: el reparto del mes según los apartados que configuras en
// Configuración → Reparto (sustituye al 50/30/20 fijo y al objetivo de ahorro fijo).
// La referencia de cada apartado es su porcentaje de lo que entra en el mes. Solo el
// ahorro lleva veredicto: el de metas enseña lo traspasado a caprichos, sin decir si se
// cumple (eso queda para los informes).
export function RepartoMes({ moneda, etiquetaMes, descripcionMes, apartados, hastaHoy, cierre }: DatosRepartoMes & { moneda: string }) {
  const formatEUR = (v: number) => formatMoneda(v, moneda);
  const color = (i: number, tipo: string) => (tipo === "ahorro" ? COLOR_AHORRO : COLORES[i % COLORES.length]);
  const haySinApartado = Math.abs(hastaHoy.sinApartado) >= 0.5 || Math.abs(cierre.sinApartado) >= 0.5;
  const ahorro = apartados.find((a) => a.tipo === "ahorro");
  const objetivoAhorro = ahorro ? (cierre.ingresos * ahorro.porcentaje) / 100 : null;
  const pct = (valor: number, ingresos: number) => (ingresos > 0 ? `${Math.round((valor / ingresos) * 100)} %` : "—");

  const barra = (r: RepartoApartados) => [
    ...apartados.map((a, i) => ({ clave: a.id, valor: r.porApartado[a.id] ?? 0, color: color(i, a.tipo) })),
    { clave: "sin", valor: r.sinApartado, color: "bg-gridline" },
  ];

  return (
    <div className="rounded-card border border-border bg-surface p-7 shadow-card">
      <h2 className="font-sora text-lg font-semibold text-ink">Reparto · {etiquetaMes}</h2>
      <p className="mb-4 mt-1 max-w-2xl text-[13px] text-ink-secondary">
        Cómo se reparte lo que entra este mes según tus apartados:{" "}
        {apartados.map((a) => `${a.nombre} ${a.porcentaje.toLocaleString("es-ES")} %`).join(" · ")}. {descripcionMes}
      </p>

      <div className="mb-5 flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
        {apartados.map((a, i) => (
          <span key={a.id} className="flex items-center gap-1.5">
            <span className={`inline-block h-2 w-2 rounded-sm ${color(i, a.tipo)}`} />
            {a.nombre}
          </span>
        ))}
        {haySinApartado && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-sm bg-gridline" />
            Sin apartado
          </span>
        )}
      </div>

      <div className="space-y-4">
        <Fila titulo="Referencia" detalle="Tus porcentajes">
          <Barra partes={apartados.map((a, i) => ({ clave: a.id, valor: a.porcentaje, color: color(i, a.tipo) }))} />
        </Fila>
        <Fila titulo="Hasta hoy" detalle={`Entrado: ${formatEUR(hastaHoy.ingresos)}`}>
          {hastaHoy.ingresos > 0 ? (
            <Barra partes={barra(hastaHoy)} />
          ) : (
            <p className="text-[13px] text-ink-tertiary">Todavía no ha entrado ningún ingreso este mes.</p>
          )}
        </Fila>
        <Fila titulo="Previsión al cierre" detalle={`Entrará: ${formatEUR(cierre.ingresos)}`}>
          {cierre.ingresos > 0 ? (
            <Barra partes={barra(cierre)} />
          ) : (
            <p className="text-[13px] text-ink-tertiary">No hay ingresos previstos para este mes.</p>
          )}
        </Fila>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-ink-tertiary">
              <th className="py-2 pr-3 font-semibold">Apartado</th>
              <th className="py-2 pr-3 text-right font-semibold">Referencia</th>
              <th className="py-2 pr-3 text-right font-semibold">Hasta hoy</th>
              <th className="py-2 text-right font-semibold">Previsión al cierre</th>
            </tr>
          </thead>
          <tbody>
            {[
              ...apartados.map((a) => ({
                clave: a.id,
                nombre: a.nombre,
                nota:
                  a.tipo === "metas"
                    ? "lo traspasado a tus cuentas de caprichos"
                    : a.tipo === "ahorro"
                      ? "lo que queda"
                      : a.tipo === "inversion"
                        ? "aportaciones menos rescates"
                        : undefined,
                ref: (cierre.ingresos * a.porcentaje) / 100 as number | null,
                hoy: hastaHoy.porApartado[a.id] ?? 0,
                fin: cierre.porApartado[a.id] ?? 0,
                ahorro: a.tipo === "ahorro",
              })),
              ...(haySinApartado
                ? [{ clave: "sin", nombre: "Sin apartado", nota: undefined, ref: null, hoy: hastaHoy.sinApartado, fin: cierre.sinApartado, ahorro: false }]
                : []),
            ].map((f) => (
              <tr key={f.clave} className="border-b border-border last:border-b-0">
                <td className="py-2.5 pr-3 text-ink">
                  {f.nombre}
                  {f.nota && <span className="block text-[11px] text-ink-tertiary">{f.nota}</span>}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums text-ink-tertiary">
                  {f.ref === null ? "—" : formatEUR(f.ref)}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums text-ink">
                  {formatEUR(f.hoy)} <span className="text-ink-tertiary">· {pct(f.hoy, hastaHoy.ingresos)}</span>
                </td>
                <td
                  className={`py-2.5 text-right font-semibold tabular-nums ${f.ahorro && f.fin < 0 ? "text-danger" : "text-ink"}`}
                >
                  {formatEUR(f.fin)} <span className="font-normal text-ink-tertiary">· {pct(f.fin, cierre.ingresos)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-col gap-1 text-[13px] text-ink-secondary">
        {ahorro && objetivoAhorro !== null && cierre.ingresos > 0 && (
          <p>
            Objetivo de ahorro: <span className="font-semibold text-ink">{formatEUR(objetivoAhorro)}</span> (el{" "}
            {ahorro.porcentaje.toLocaleString("es-ES")} % de lo que entra) · previsión al cierre{" "}
            <span className={`font-semibold ${cierre.ahorro >= objetivoAhorro - 0.005 ? "text-success" : "text-danger"}`}>
              {formatEUR(cierre.ahorro)} — {cierre.ahorro >= objetivoAhorro - 0.005 ? "se cumple" : "no se cumple"}
            </span>
          </p>
        )}
        {haySinApartado && (
          <p className="text-ink-tertiary">
            Hay movimientos en categorías sin apartado o sin categoría.{" "}
            <Link href="/configuracion?tab=reparto" className="font-semibold text-accent">
              Asígnales un apartado en Configuración → Reparto
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  );
}
