"use client";

import { useState } from "react";
import Link from "next/link";
import {
  btnPrimaryClass,
  btnSecondaryClass,
  cardClass,
  inputClass,
  labelClass,
  rowDelClass,
  rowLinkClass,
  tableWrapClass,
} from "@/components/formStyles";
import { formatMoneda } from "@/lib/formato";
import { fechaLegible } from "@/lib/cuentasCerradas";
import type { ResultadoMeta } from "./actions";

type Ambito = "personal" | "conjunto";

export type ResumenVista = {
  ambito: Ambito;
  fondo: number;
  cuentas: { id: string; nombre: string; saldo: number }[];
  ingresosMedios: number;
  objetivo: number | null;
  flujo: number[];
};

export type FilaMeta = {
  id: string;
  nombre: string;
  precio: number;
  ambito: Ambito;
  estado: "activa" | "comprada" | "cancelada";
  importe_compra: number | null;
  comprada_en: string | null;
  aprobada: boolean;
  falta: number;
  sinCuentas: boolean;
  estimacion: string | null;
};

export type GastoCandidato = {
  id: string;
  fecha: string;
  descripcion: string;
  importe: number; // en positivo
  cuenta: string;
  ambito: Ambito;
};

type Accion = (formData: FormData) => Promise<ResultadoMeta>;

const ETIQUETA: Record<Ambito, string> = { personal: "Personal", conjunto: "Conjunta" };

function Mensaje({ r }: { r: ResultadoMeta | null }) {
  if (!r) return null;
  if (!r.ok)
    return (
      <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger">
        {r.error}
      </p>
    );
  if (r.aviso)
    return (
      <p role="status" className="rounded-btn border border-forecast/40 bg-forecast/10 px-3 py-2.5 text-[13px] text-ink">
        {r.aviso}
      </p>
    );
  return null;
}

function CamposMeta({ meta }: { meta?: FilaMeta }) {
  return (
    <>
      <div className="min-w-[220px] flex-1">
        <label className={labelClass}>Qué quieres comprar</label>
        <input name="nombre" required defaultValue={meta?.nombre ?? ""} className={inputClass} maxLength={120} />
      </div>
      <div className="w-36">
        <label className={labelClass}>Precio</label>
        <input
          name="precio"
          type="number"
          step="0.01"
          min="0.01"
          required
          defaultValue={meta?.precio ?? ""}
          className={inputClass}
        />
      </div>
      <div className="w-40">
        <label className={labelClass}>Propiedad</label>
        <select name="ambito" defaultValue={meta?.ambito ?? "personal"} className={inputClass}>
          <option value="personal">Personal</option>
          <option value="conjunto">Conjunta</option>
        </select>
      </div>
    </>
  );
}

function FilaActiva({
  meta,
  moneda,
  gastos,
  actualizarMeta,
  cancelarMeta,
  comprarMeta,
  avisar,
}: {
  meta: FilaMeta;
  moneda: string;
  gastos: GastoCandidato[];
  actualizarMeta: Accion;
  cancelarMeta: Accion;
  comprarMeta: Accion;
  avisar: (r: ResultadoMeta) => void;
}) {
  const [modo, setModo] = useState<"ver" | "editar" | "comprar" | "cancelar">("ver");
  const [resultado, setResultado] = useState<ResultadoMeta | null>(null);
  const [pendiente, setPendiente] = useState(false);

  const ejecutar = async (accion: Accion, fd: FormData) => {
    setPendiente(true);
    const r = await accion(fd);
    setPendiente(false);
    // Al comprar o cancelar la fila desaparece: el aviso se enseña arriba, fuera de ella.
    if (r.ok && accion !== actualizarMeta) avisar(r);
    else setResultado(r);
    if (r.ok) setModo("ver");
  };

  // Primero los gastos de su misma propiedad; los de la otra quedan al final, por si acaso.
  const ordenados = [...gastos].sort((a, b) => Number(b.ambito === meta.ambito) - Number(a.ambito === meta.ambito));

  return (
    <li className="space-y-3 border-b border-border px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-semibold text-ink">{meta.nombre}</p>
          <p className="mt-0.5 text-[13px] text-ink-secondary">
            {formatMoneda(meta.precio, moneda)} · {ETIQUETA[meta.ambito]}
          </p>
        </div>
        <div className="text-right">
          {meta.aprobada ? (
            <span className="rounded-full bg-success/10 px-2.5 py-1 text-[12px] font-semibold text-success">
              Aprobada
            </span>
          ) : meta.sinCuentas ? (
            <span className="text-[12px] text-ink-tertiary">Sin cuenta de caprichos {ETIQUETA[meta.ambito].toLowerCase()}: no se puede aprobar</span>
          ) : (
            <>
              <p className="text-[13px] font-semibold text-ink">Faltan {formatMoneda(meta.falta, moneda)}</p>
              <p className="text-[12px] text-ink-tertiary">
                {meta.estimacion ? `Estimada para ${meta.estimacion}` : "Sin fecha estimada con la previsión actual"}
              </p>
            </>
          )}
        </div>
      </div>

      {modo === "ver" && (
        <div className="flex flex-wrap gap-4">
          <button type="button" className={rowLinkClass} onClick={() => setModo("comprar")}>
            Marcar como comprada
          </button>
          <button type="button" className={rowLinkClass} onClick={() => setModo("editar")}>
            Editar
          </button>
          <button type="button" className={rowDelClass} onClick={() => setModo("cancelar")}>
            Cancelar meta
          </button>
        </div>
      )}

      {modo === "editar" && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            fd.set("id", meta.id);
            void ejecutar(actualizarMeta, fd);
          }}
        >
          <CamposMeta meta={meta} />
          <button type="submit" disabled={pendiente} className={btnPrimaryClass}>
            Guardar
          </button>
          <button type="button" onClick={() => setModo("ver")} className={btnSecondaryClass}>
            Volver
          </button>
        </form>
      )}

      {modo === "comprar" &&
        (ordenados.length === 0 ? (
          <div className="space-y-2">
            <p className="text-[13px] text-ink-secondary">
              Para marcarla como comprada hace falta el gasto de la compra en una cuenta de caprichos, y no hay ninguno
              de los últimos seis meses sin asociar. Registra el gasto (o importa el extracto) y vuelve aquí.
            </p>
            <button type="button" onClick={() => setModo("ver")} className={btnSecondaryClass}>
              Volver
            </button>
          </div>
        ) : (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              fd.set("id", meta.id);
              void ejecutar(comprarMeta, fd);
            }}
          >
            <div className="min-w-[320px] flex-1">
              <label className={labelClass}>Gasto de la compra (cuentas de caprichos)</label>
              <select name="movimiento_id" required className={inputClass} defaultValue="">
                <option value="" disabled>
                  Elige el gasto…
                </option>
                {ordenados.map((g) => (
                  <option key={g.id} value={g.id}>
                    {fechaLegible(g.fecha)} · {g.descripcion} · {formatMoneda(g.importe, moneda)} · {g.cuenta}
                    {g.ambito !== meta.ambito ? ` (${ETIQUETA[g.ambito].toLowerCase()})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={pendiente} className={btnPrimaryClass}>
              Marcar como comprada
            </button>
            <button type="button" onClick={() => setModo("ver")} className={btnSecondaryClass}>
              Volver
            </button>
            <p className="w-full text-[12px] text-ink-tertiary">
              Si el gasto no coincide con el precio, manda el gasto. Una vez comprada, la meta queda bloqueada.
            </p>
          </form>
        ))}

      {modo === "cancelar" && (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[13px] text-ink-secondary">
            La meta desaparece de la lista; el dinero sigue en tus cuentas de caprichos. ¿La cancelas?
          </span>
          <button
            type="button"
            disabled={pendiente}
            className={btnPrimaryClass}
            onClick={() => {
              const fd = new FormData();
              fd.set("id", meta.id);
              void ejecutar(cancelarMeta, fd);
            }}
          >
            Sí, cancelar
          </button>
          <button type="button" onClick={() => setModo("ver")} className={btnSecondaryClass}>
            Volver
          </button>
        </div>
      )}
      <Mensaje r={resultado} />
    </li>
  );
}

export function MetasClient({
  moneda,
  vistas,
  porcentajeMetas,
  metas,
  gastos,
  crearMeta,
  actualizarMeta,
  cancelarMeta,
  comprarMeta,
}: {
  moneda: string;
  vistas: ResumenVista[];
  porcentajeMetas: number | null;
  metas: FilaMeta[];
  gastos: GastoCandidato[];
  crearMeta: Accion;
  actualizarMeta: Accion;
  cancelarMeta: Accion;
  comprarMeta: Accion;
}) {
  const [resultado, setResultado] = useState<ResultadoMeta | null>(null);
  const [pendiente, setPendiente] = useState(false);
  const [avisoLista, setAvisoLista] = useState<ResultadoMeta | null>(null);
  const activas = metas.filter((m) => m.estado === "activa");
  const compradas = metas.filter((m) => m.estado === "comprada");
  const sinCuentas = vistas.every((v) => v.cuentas.length === 0);

  return (
    <div className="space-y-6">
      {sinCuentas && (
        <p className="max-w-3xl rounded-btn border border-forecast/40 bg-forecast/10 px-3 py-2.5 text-[13px] text-ink">
          No tienes ninguna cuenta marcada como de caprichos, así que el fondo es cero y ninguna meta se puede aprobar.
          Márcala desde la ficha de la cuenta, en{" "}
          <Link href="/cuentas" className="font-semibold text-accent">
            Cuentas
          </Link>
          .
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {vistas.map((v) => (
          <section key={v.ambito} className={cardClass}>
            <h2 className="text-[12px] font-semibold uppercase tracking-wide text-ink-tertiary">
              Fondo {ETIQUETA[v.ambito].toLowerCase()}
            </h2>
            <p className="mt-1 font-sora text-[26px] font-bold text-ink">{formatMoneda(v.fondo, moneda)}</p>
            {v.cuentas.length > 0 ? (
              <ul className="mt-2 space-y-0.5 text-[13px] text-ink-secondary">
                {v.cuentas.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <Link href={`/cuentas/${c.id}`} className="hover:text-accent">
                      {c.nombre}
                    </Link>
                    <span>{formatMoneda(c.saldo, moneda)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13px] text-ink-tertiary">Sin cuentas de caprichos {ETIQUETA[v.ambito].toLowerCase()}s abiertas.</p>
            )}
            {v.objetivo !== null && porcentajeMetas !== null && (
              <p className="mt-3 border-t border-border pt-3 text-[13px] text-ink-secondary">
                Este mes toca traspasar a caprichos{" "}
                <span className="font-semibold text-ink">{formatMoneda(v.objetivo, moneda)}</span> en total (el{" "}
                {porcentajeMetas.toLocaleString("es-ES")} % de {formatMoneda(v.ingresosMedios, moneda)} de ingresos
                medios previstos). Repártelo entre tus cuentas como prefieras.
              </p>
            )}
          </section>
        ))}
      </div>

      <section className={cardClass}>
        <h2 className="font-sora text-[17px] font-semibold text-ink">Nueva meta</h2>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            setPendiente(true);
            const r = await crearMeta(new FormData(form));
            setPendiente(false);
            setResultado(r);
            if (r.ok) form.reset();
          }}
        >
          <CamposMeta />
          <button type="submit" disabled={pendiente} className={btnPrimaryClass}>
            Añadir meta
          </button>
        </form>
        <div className="mt-3">
          <Mensaje r={resultado} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sora text-[17px] font-semibold text-ink">Metas activas</h2>
        <Mensaje r={avisoLista} />
        {activas.length === 0 ? (
          <p className="text-[13px] text-ink-tertiary">Todavía no tienes metas de compra.</p>
        ) : (
          <ul className={tableWrapClass}>
            {activas.map((m) => (
              <FilaActiva
                key={m.id}
                meta={m}
                moneda={moneda}
                gastos={gastos}
                actualizarMeta={actualizarMeta}
                cancelarMeta={cancelarMeta}
                comprarMeta={comprarMeta}
                avisar={setAvisoLista}
              />
            ))}
          </ul>
        )}
      </section>

      {compradas.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-sora text-[17px] font-semibold text-ink">Compradas</h2>
          <div className={tableWrapClass}>
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border text-left text-[12px] text-ink-tertiary">
                  <th className="px-5 py-2.5 font-semibold">Meta</th>
                  <th className="px-5 py-2.5 font-semibold">Propiedad</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Precio</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Gasto real</th>
                  <th className="px-5 py-2.5 font-semibold">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {compradas.map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-b-0">
                    <td className="px-5 py-2.5 text-ink">{m.nombre}</td>
                    <td className="px-5 py-2.5 text-ink-secondary">{ETIQUETA[m.ambito]}</td>
                    <td className="px-5 py-2.5 text-right text-ink-secondary">{formatMoneda(m.precio, moneda)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-ink">
                      {m.importe_compra === null ? "—" : formatMoneda(m.importe_compra, moneda)}
                    </td>
                    <td className="px-5 py-2.5 text-ink-secondary">{m.comprada_en ? fechaLegible(m.comprada_en) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
