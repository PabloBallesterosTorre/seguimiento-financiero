"use client";

import { useState } from "react";
import Link from "next/link";
import { LogoBanco } from "@/components/LogoBanco";
import { btnPrimaryClass, btnSecondaryClass, cardClass, inputClass, labelClass } from "@/components/formStyles";
import type { BancoConLogo } from "@/lib/bancos";

type Accion = (formData: FormData) => Promise<{ ok: boolean; error?: string }>;

function FormBanco({
  banco,
  action,
  onCerrar,
}: {
  banco?: BancoConLogo;
  action: Accion;
  onCerrar: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <form
      action={async (formData) => {
        setGuardando(true);
        const r = await action(formData);
        setGuardando(false);
        if (!r.ok) {
          setError(r.error ?? "No se ha podido guardar.");
          return;
        }
        onCerrar();
      }}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
    >
      {banco && <input type="hidden" name="id" value={banco.id} />}
      <div>
        <label className={labelClass}>Nombre del banco</label>
        <input name="nombre" required defaultValue={banco?.nombre} className={inputClass} placeholder="Mi banco" />
      </div>
      {/* Glosario v2, mejora 1: el logo de un banco propio es obligatorio. Al editar, si no
          se sube otro, se mantiene el actual (nunca queda vacío). */}
      <div>
        <label className={labelClass}>{banco ? "Cambiar logo (opcional)" : "Logo"}</label>
        <input
          name="logo"
          type="file"
          required={!banco}
          accept="image/png,image/jpeg,image/webp"
          className="block w-full text-[13px] text-ink-secondary file:mr-3 file:rounded-btn file:border-0 file:bg-chip file:px-3 file:py-2 file:text-[13px] file:font-semibold file:text-ink"
        />
        <p className="mt-1.5 text-xs text-ink-tertiary">
          PNG, JPEG o WebP, hasta 512 KB.{" "}
          {banco ? "Si no subes otro, se mantiene el actual." : "Es obligatorio: sin logo no se crea el banco."}
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-btn bg-danger/10 px-3 py-2.5 text-[13px] font-semibold text-danger sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2.5 sm:col-span-2">
        <button type="submit" disabled={guardando} className={btnPrimaryClass}>
          {banco ? "Guardar" : "Crear banco"}
        </button>
        <button type="button" onClick={onCerrar} className={btnSecondaryClass}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function BancosClient({
  bancos,
  cuentasPorBanco,
  crearBanco,
  actualizarBanco,
}: {
  bancos: BancoConLogo[];
  cuentasPorBanco: Record<string, number>;
  crearBanco: Accion;
  actualizarBanco: Accion;
}) {
  const [abierto, setAbierto] = useState<"nuevo" | string | null>(null);
  const catalogo = bancos.filter((b) => b.es_defecto);
  const propios = bancos.filter((b) => !b.es_defecto);

  const tarjeta = (b: BancoConLogo) => {
    const n = cuentasPorBanco[b.id] ?? 0;
    return (
      <li key={b.id} className="flex flex-col rounded-card border border-border bg-surface p-4 shadow-card">
        <div className="flex items-center gap-3">
          <LogoBanco nombre={b.nombre} url={b.logoUrl} tamano={44} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{b.nombre}</p>
            <p className="text-xs text-ink-tertiary">
              {n === 0 ? "Sin cuentas" : n === 1 ? "1 cuenta" : `${n} cuentas`}
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3.5 text-[13px] font-semibold">
          <Link href={`/cuentas?nueva=1&banco=${b.id}`} className="text-accent hover:underline">
            + Crear cuenta
          </Link>
          {!b.es_defecto && (
            <button type="button" onClick={() => setAbierto(abierto === b.id ? null : b.id)} className="text-ink-tertiary hover:text-ink">
              Editar
            </button>
          )}
        </div>
        {abierto === b.id && (
          <div className="mt-4 border-t border-border pt-4">
            <FormBanco banco={b} action={actualizarBanco} onCerrar={() => setAbierto(null)} />
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-8">
      {abierto === "nuevo" ? (
        <div className={cardClass}>
          <h2 className="mb-5 font-sora text-base font-semibold text-ink">Nuevo banco</h2>
          <FormBanco action={crearBanco} onCerrar={() => setAbierto(null)} />
        </div>
      ) : (
        <button type="button" onClick={() => setAbierto("nuevo")} className={btnPrimaryClass}>
          + Nuevo banco
        </button>
      )}

      {propios.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-sora text-base font-semibold text-ink">Tus bancos</h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{propios.map(tarjeta)}</ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-sora text-base font-semibold text-ink">Catálogo</h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{catalogo.map(tarjeta)}</ul>
      </section>
    </div>
  );
}
