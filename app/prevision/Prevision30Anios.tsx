"use client";

import { Fragment, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { COLOR } from "@/lib/coloresGraficos";
import { formatMoneda, formatMonedaTabla } from "@/lib/formato";
import type { Vista } from "@/lib/proyeccion";
import type { AnioProyeccion, CifrasHoy } from "@/lib/proyeccionAnual";

const VISTAS: { valor: Vista; etiqueta: string }[] = [
  { valor: "personal", etiqueta: "Personal" },
  { valor: "conjunto", etiqueta: "Conjunta" },
  { valor: "total", etiqueta: "Total" },
];

function nombreMes(clave: string) {
  const [y, m] = clave.split("-").map(Number);
  const texto = new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Glosario v2, mejora 6: la previsión a 30 años (líquido, inversión, deuda y patrimonio),
// por años desplegables a meses, con o sin deuda y en tres vistas. Los números salen de
// lib/proyeccion (mejora 4); esta pantalla solo los enseña.
export function Prevision30Anios({
  datos,
  hoy,
  moneda,
  avisos,
}: {
  datos: Record<Vista, AnioProyeccion[]>;
  // La foto de hoy (lo que antes enseñaba el Planificador arriba), en las mismas vistas.
  hoy: Record<Vista, CifrasHoy>;
  moneda: string;
  avisos: string[];
}) {
  const [vista, setVista] = useState<Vista>("total");
  const [conDeuda, setConDeuda] = useState(true);
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());
  const anios = datos[vista];
  const formatEUR = (v: number) => formatMonedaTabla(v, moneda);
  const patrimonio = (f: { patrimonioConDeuda: number; patrimonioSinDeuda: number }) =>
    conDeuda ? f.patrimonioConDeuda : f.patrimonioSinDeuda;

  const foto = hoy[vista];
  const puntos = [{ etiqueta: "Hoy", ...foto }, ...anios].map((a) => ({
    anio: a.etiqueta,
    liquidez: Math.round(a.liquidez),
    inversion: Math.round(a.inversion),
    deuda: Math.round(a.deuda),
    patrimonio: Math.round(patrimonio(a)),
  }));

  const alternar = (anio: string) =>
    setAbiertos((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(anio)) nuevo.delete(anio);
      else nuevo.add(anio);
      return nuevo;
    });

  const boton = (activo: boolean) =>
    `rounded-full px-3 py-1 text-[13px] font-semibold ${activo ? "bg-ink text-on-ink" : "text-ink-secondary hover:text-ink"}`;

  const celdas = (f: CifrasHoy & { flujoNeto?: number }) => (
    <>
      <td className={`px-4 py-2.5 text-right tabular-nums ${f.flujoNeto === undefined ? "text-ink-tertiary" : f.flujoNeto < 0 ? "text-danger" : "text-success"}`}>
        {f.flujoNeto === undefined ? "—" : `${f.flujoNeto > 0 ? "+" : f.flujoNeto < 0 ? "−" : ""}${formatEUR(Math.abs(f.flujoNeto))}`}
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums text-ink-secondary">{formatEUR(f.liquidez)}</td>
      <td className="px-4 py-2.5 text-right tabular-nums text-ink-secondary">{formatEUR(f.inversion)}</td>
      {conDeuda && <td className="px-4 py-2.5 text-right tabular-nums text-ink-secondary">{formatEUR(f.deuda)}</td>}
      <td className={`px-4 py-2.5 text-right font-semibold tabular-nums ${patrimonio(f) < 0 ? "text-danger" : "text-ink"}`}>
        {formatEUR(patrimonio(f))}
      </td>
    </>
  );

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-[22px] shadow-card sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-sora text-base font-semibold text-ink">Patrimonio a 30 años</h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-full bg-chip p-0.5">
            {VISTAS.map((v) => (
              <button key={v.valor} type="button" onClick={() => setVista(v.valor)} className={boton(vista === v.valor)}>
                {v.etiqueta}
              </button>
            ))}
          </div>
          <div className="flex rounded-full bg-chip p-0.5">
            <button type="button" onClick={() => setConDeuda(true)} className={boton(conDeuda)}>
              Con deuda
            </button>
            <button type="button" onClick={() => setConDeuda(false)} className={boton(!conDeuda)}>
              Sin deuda
            </button>
          </div>
        </div>
      </div>

      <p className="text-[13px] text-ink-tertiary">
        Saldos previstos al cierre de cada año. {conDeuda ? "El patrimonio descuenta la deuda." : "El patrimonio no descuenta la deuda."}{" "}
        Pulsa un año para ver sus meses.
      </p>

      <details className="max-w-3xl">
        <summary className="cursor-pointer list-none text-[13px] font-semibold text-accent hover:underline">
          Cómo se calcula
        </summary>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">
          Parte de los saldos de hoy. Cada categoría se repite con su historia: si tiene 4 movimientos
          o menos al año, se repiten tal cual (mismo mes e importe); si tiene más, se usa su media. Se
          suman las cuotas de las deudas según su plan de amortización, los intereses de las cuentas
          remuneradas, los apuntes futuros y, en las inversiones, su aportación recurrente y su
          rentabilidad esperada. Los activos se quedan en su valor de hoy. «Ingresos − gastos» no
          resta lo que aportas a inversión, porque ese dinero sigue siendo tuyo.
        </p>
      </details>

      {avisos.length > 0 && (
        <ul className="space-y-1 rounded-btn border border-warning/40 bg-warning/10 px-4 py-2.5 text-[12px] text-ink-secondary">
          {avisos.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      )}

      {puntos.length > 1 && (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={puntos} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLOR.rejilla} />
              <XAxis dataKey="anio" tick={{ fontSize: 11, fill: COLOR.eje }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: COLOR.eje }} tickFormatter={(v) => formatMoneda(Number(v), moneda)} width={90} />
              <Tooltip
                formatter={(value) => formatMoneda(Number(value), moneda)}
                contentStyle={{ fontSize: 12, fontFamily: "var(--font-manrope)" }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="liquidez" name="Líquido" stroke={COLOR.acento} dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="inversion" name="Inversión" stroke={COLOR.serieAzul} dot={false} strokeWidth={2} />
              {conDeuda && (
                <Line type="monotone" dataKey="deuda" name="Deuda" stroke={COLOR.peligro} dot={false} strokeWidth={2} />
              )}
              <Line type="monotone" dataKey="patrimonio" name="Patrimonio" stroke={COLOR.exito} dot={false} strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-ink-tertiary">
              <th className="px-4 py-2.5 text-left font-semibold">Año</th>
              <th className="px-4 py-2.5 text-right font-semibold">Ingresos − gastos</th>
              <th className="px-4 py-2.5 text-right font-semibold">Líquido</th>
              <th className="px-4 py-2.5 text-right font-semibold">Inversión</th>
              {conDeuda && <th className="px-4 py-2.5 text-right font-semibold">Deuda</th>}
              <th className="px-4 py-2.5 text-right font-semibold">Patrimonio</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-border bg-success/5">
              <td className="px-4 py-2.5 font-semibold text-ink">
                Hoy <span className="ml-1 rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">Real</span>
              </td>
              {celdas(foto)}
            </tr>
            {anios.map((a) => (
              <Fragment key={a.etiqueta}>
                <tr className="cursor-pointer border-t border-border hover:bg-chip/50" onClick={() => alternar(a.etiqueta)}>
                  <td className="px-4 py-2.5 font-semibold text-ink">
                    <button type="button" aria-expanded={abiertos.has(a.etiqueta)} className="inline-flex items-center gap-1.5">
                      <span className="w-3 text-ink-tertiary">{abiertos.has(a.etiqueta) ? "▾" : "▸"}</span>
                      {a.etiqueta}
                    </button>
                  </td>
                  {celdas(a)}
                </tr>
                {abiertos.has(a.etiqueta) &&
                  a.meses.map((m) => (
                    <tr key={m.etiqueta} className="border-t border-border bg-page text-[13px]">
                      <td className="py-2 pl-10 pr-4 text-ink-tertiary">{nombreMes(m.etiqueta)}</td>
                      {celdas(m)}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
