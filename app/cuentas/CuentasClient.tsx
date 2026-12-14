"use client";

import { Fragment, useState } from "react";
import { CuentaForm } from "./CuentaForm";
import { formatMonedaTabla, formatPorcentaje } from "@/lib/formato";
import { ordenarFilas, type OrdenTabla } from "@/lib/ordenTabla";
import { useOrdenTabla, ThOrdenable } from "@/components/OrdenTabla";
import { camposPendientesCuenta } from "@/lib/cuentas";
import { formatearIban } from "@/lib/iban";
import Link from "next/link";
import { LogoBanco } from "@/components/LogoBanco";
import type { BancoConLogo } from "@/lib/bancos";

type Cuenta = {
  id: string;
  banco_id?: string | null;
  activa?: boolean;
  banco_nombre: string;
  nombre: string;
  tipo: string;
  ambito?: string;
  saldo_actual: number;
  iban: string | null;
  sin_iban?: boolean;
  otro_propietario?: string | null;
  es_remunerada: boolean;
  tipo_interes: number | null;
  periodicidad_pago_interes: string | null;
  es_caprichos?: boolean;
};

type Desfase = { cuentaId: string; desfase: number; saldoEsperado: number };

function interesesDoceMeses(saldo: number, tipoAnual: number): number {
  return saldo * (Math.pow(1 + tipoAnual / 100 / 12, 12) - 1);
}

export function CuentasClient({
  cuentas,
  moneda,
  crearCuenta,
  actualizarCuenta,
  recalcularSaldoCuenta,
  alternarExclusionInformes,
  cuentasExcluidas,
  desfases = {},
  ordenInicial = null,
  bancos,
  abrirNueva = false,
  bancoInicial = null,
}: {
  cuentas: Cuenta[];
  moneda: string;
  crearCuenta: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  actualizarCuenta: (formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  bancos: BancoConLogo[];
  abrirNueva?: boolean;
  bancoInicial?: string | null;
  recalcularSaldoCuenta: (formData: FormData) => void;
  alternarExclusionInformes: (formData: FormData) => void;
  cuentasExcluidas: string[];
  desfases?: Record<string, Desfase>;
  ordenInicial?: OrdenTabla;
}) {
  const excluidas = new Set(cuentasExcluidas);
  const formatEUR = (v: number) => formatMonedaTabla(v, moneda);
  const [abierto, setAbierto] = useState<"nueva" | string | null>(abrirNueva ? "nueva" : null);
  const logoDe = new Map(bancos.map((b) => [b.id, b.logoUrl]));
  const { orden, toggle } = useOrdenTabla("cuentas", ordenInicial);
  // Glosario v2, mejora 2: por defecto se ven las cuentas abiertas; las cerradas, con el filtro.
  const [verEstado, setVerEstado] = useState<"abiertas" | "cerradas">("abiertas");
  const numCerradas = cuentas.filter((c) => c.activa === false).length;
  const cuentasVisibles = cuentas.filter((c) => (verEstado === "cerradas" ? c.activa === false : c.activa !== false));

  const cuentasOrdenadas = ordenarFilas(cuentasVisibles, orden, {
    banco: (c) => c.banco_nombre,
    cuenta: (c) => c.nombre,
    tipo: (c) => c.tipo,
    propiedad: (c) => c.ambito ?? "personal",
    estado: (c) => (c.activa === false ? 1 : 0),
    remunerada: (c) => (c.es_remunerada ? Number(c.tipo_interes ?? 0) : null),
    saldo: (c) => Number(c.saldo_actual),
  });

  const cuentasDescuadradas = cuentas.filter((c) => desfases[c.id]);
  // Cuentas dadas de alta antes de las reglas del glosario (IBAN obligatorio, otro
  // propietario en las conjuntas…). No se bloquean: se avisa hasta que se completen.
  const fichasIncompletas = cuentas
    .map((c) => ({
      cuenta: c,
      pendientes: camposPendientesCuenta({
        banco_id: c.banco_id ?? null,
        periodicidad_pago_interes: c.periodicidad_pago_interes,
        tipo: c.tipo,
        ambito: c.ambito ?? "personal",
        iban: c.iban,
        sin_iban: c.sin_iban ?? false,
        otro_propietario: c.otro_propietario ?? null,
        es_remunerada: c.es_remunerada,
        tipo_interes: c.tipo_interes,
      }),
    }))
    .filter((f) => f.pendientes.length > 0);
  const totalIncluidas = cuentas.filter((c) => !excluidas.has(c.id)).reduce((s, c) => s + Number(c.saldo_actual), 0);
  const totalTodas = cuentas.reduce((s, c) => s + Number(c.saldo_actual), 0);

  return (
    <div className="space-y-6">
      {cuentasDescuadradas.length > 0 && (
        <div className="rounded-card border border-danger/30 bg-danger/5 p-5">
          <p className="text-sm font-semibold text-danger">
            {cuentasDescuadradas.length === 1
              ? "Una cuenta no cuadra con sus movimientos"
              : `${cuentasDescuadradas.length} cuentas no cuadran con sus movimientos`}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-secondary">
            El saldo guardado debería ser el saldo inicial más todos los movimientos de la cuenta. Cuando
            no coincide, es que alguna operación no llegó a completarse. Recalcular reconstruye el saldo
            desde los movimientos, que son la fuente fiable.
          </p>
          <ul className="mt-3 space-y-2">
            {cuentasDescuadradas.map((cuenta) => {
              const d = desfases[cuenta.id];
              return (
                <li key={cuenta.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
                  <span className="font-semibold text-ink">
                    {cuenta.banco_nombre} — {cuenta.nombre}
                  </span>
                  <span className="text-ink-secondary">
                    muestra {formatEUR(Number(cuenta.saldo_actual))} y debería mostrar{" "}
                    {formatEUR(d.saldoEsperado)}
                  </span>
                  <span className="rounded-full bg-danger/10 px-2 py-0.5 font-semibold text-danger">
                    {d.desfase > 0 ? "+" : ""}
                    {formatEUR(d.desfase)}
                  </span>
                  <form action={recalcularSaldoCuenta}>
                    <input type="hidden" name="id" value={cuenta.id} />
                    <button type="submit" className="font-semibold text-accent hover:underline">
                      Recalcular saldo
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {fichasIncompletas.length > 0 && (
        <div className="rounded-card border border-forecast/30 bg-forecast/10 p-5">
          <p className="text-sm font-semibold text-ink">
            {fichasIncompletas.length === 1
              ? "Una cuenta tiene la ficha incompleta"
              : `${fichasIncompletas.length} cuentas tienen la ficha incompleta`}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-secondary">
            Sin el IBAN la app no puede reconocer los traspasos entre tus cuentas, y una cuenta
            conjunta necesita el nombre del otro propietario.
          </p>
          <ul className="mt-3 space-y-1.5 text-[13px]">
            {fichasIncompletas.map(({ cuenta, pendientes }) => (
              <li key={cuenta.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-ink">
                  {cuenta.banco_nombre} — {cuenta.nombre}
                </span>
                <span className="text-ink-secondary">falta: {pendientes.join(", ")}</span>
                <button
                  type="button"
                  onClick={() => setAbierto(cuenta.id)}
                  className="font-semibold text-accent hover:underline"
                >
                  Completar
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {abierto === "nueva" ? (
        <div className="rounded-card border border-border bg-surface p-7 shadow-card">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-sora text-base font-semibold text-ink">Añadir cuenta</h2>
            <button type="button" onClick={() => setAbierto(null)} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
              Cancelar
            </button>
          </div>
          <CuentaForm
            action={crearCuenta}
            bancos={bancos}
            bancoInicial={bancoInicial}
            onCancelar={() => setAbierto(null)}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto("nueva")}
          className="rounded-btn bg-ink px-[18px] py-[11px] text-sm font-semibold text-on-ink hover:bg-ink/90"
        >
          + Nueva cuenta
        </button>
      )}

      <div className="flex items-center gap-1 text-[13px]" role="group" aria-label="Estado de las cuentas">
        {(["abiertas", "cerradas"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setVerEstado(v)}
            aria-pressed={verEstado === v}
            className={`rounded-full px-3 py-1 font-semibold ${
              verEstado === v ? "bg-ink text-on-ink" : "text-ink-secondary hover:text-ink"
            }`}
          >
            {v === "abiertas" ? `Abiertas (${cuentas.length - numCerradas})` : `Cerradas (${numCerradas})`}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <ThOrdenable columna="banco" orden={orden} onToggle={toggle}>Banco</ThOrdenable>
              <ThOrdenable columna="cuenta" orden={orden} onToggle={toggle}>Cuenta</ThOrdenable>
              <ThOrdenable columna="tipo" orden={orden} onToggle={toggle}>Tipo</ThOrdenable>
              <ThOrdenable columna="propiedad" orden={orden} onToggle={toggle}>Propiedad</ThOrdenable>
              <ThOrdenable columna="estado" orden={orden} onToggle={toggle}>Estado</ThOrdenable>
              <ThOrdenable columna="remunerada" orden={orden} onToggle={toggle}>Remunerada</ThOrdenable>
              <ThOrdenable columna="saldo" orden={orden} onToggle={toggle} align="right">Saldo</ThOrdenable>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {cuentasOrdenadas.map((cuenta) => (
              <Fragment key={cuenta.id}>
                <tr className="border-t border-border">
                  <td className="px-4 py-3.5 font-semibold text-ink">
                    <div className="flex items-center gap-2.5">
                      <LogoBanco
                        nombre={cuenta.banco_nombre}
                        url={cuenta.banco_id ? logoDe.get(cuenta.banco_id) ?? null : null}
                        tamano={28}
                      />
                      {cuenta.banco_nombre}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/cuentas/${cuenta.id}`} className="text-ink hover:text-accent hover:underline">
                        {cuenta.nombre}
                      </Link>
                      {/* Cuatro de las siete cuentas estaban excluidas de informes y esta
                          pantalla no lo decía en ninguna parte: había que ir a Configuración
                          para saberlo, siendo un estado que cambia lo que se ve en media
                          app (auditoría de diseño, tanda 11). */}
                      {cuenta.es_caprichos && (
                        <span className="rounded-full bg-capricho-soft px-2 py-0.5 text-[10px] font-semibold text-capricho">
                          Caprichos
                        </span>
                      )}
                      {excluidas.has(cuenta.id) && (
                        <span className="rounded-full bg-chip px-2 py-0.5 text-[10px] font-semibold text-ink-tertiary">
                          Fuera de informes
                        </span>
                      )}
                    </div>
                    {cuenta.iban ? (
                      <div className="text-xs text-faint">{formatearIban(cuenta.iban)}</div>
                    ) : cuenta.sin_iban ? (
                      <div className="text-xs text-faint">Sin IBAN propio</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5 text-ink-secondary">
                    {cuenta.tipo === "ahorro" ? "Ahorro" : cuenta.tipo === "corriente" ? "Corriente" : cuenta.tipo}
                  </td>
                  <td className="px-4 py-3.5 text-ink-secondary">
                    {(cuenta.ambito ?? "personal") === "conjunto" ? (
                      <>
                        Conjunta
                        {cuenta.otro_propietario && (
                          <div className="text-xs text-faint">con {cuenta.otro_propietario}</div>
                        )}
                      </>
                    ) : (
                      "Personal"
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {cuenta.activa === false ? (
                      <span className="rounded-full bg-chip px-2 py-0.5 text-[11px] font-semibold text-ink-tertiary">Cerrada</span>
                    ) : (
                      <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">Abierta</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-ink-secondary">
                    {cuenta.es_remunerada && cuenta.tipo_interes !== null ? (
                      <>
                        <span className="tabular-nums">{formatPorcentaje(Number(cuenta.tipo_interes), { decimales: 2 })}</span>
                        {/* Glosario v2, mejora 6: estimación de intereses a 12 meses con el
                            saldo de hoy, capitalizando cada mes. */}
                        {Number(cuenta.saldo_actual) > 0 && (
                          <div className="mt-0.5 text-[11px] tabular-nums text-ink-tertiary" title="Con el saldo de hoy, a 12 meses">
                            ≈ {formatEUR(interesesDoceMeses(Number(cuenta.saldo_actual), Number(cuenta.tipo_interes)))} en 12 meses
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right text-[15px] font-semibold tabular-nums text-ink">
                    {formatEUR(Number(cuenta.saldo_actual))}
                    {desfases[cuenta.id] && (
                      <div className="text-xs font-semibold text-danger">No cuadra</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <form action={alternarExclusionInformes} className="inline">
                      <input type="hidden" name="id" value={cuenta.id} />
                      <button
                        type="submit"
                        className="mr-3.5 text-[13px] font-semibold text-ink-tertiary hover:text-ink"
                        title={
                          excluidas.has(cuenta.id)
                            ? "Volver a contar esta cuenta en informes y en el resumen"
                            : "Dejar de contar esta cuenta en informes y en el resumen"
                        }
                      >
                        {excluidas.has(cuenta.id) ? "Incluir" : "Excluir"}
                      </button>
                    </form>
                    <button
                      type="button"
                      onClick={() => setAbierto(abierto === cuenta.id ? null : cuenta.id)}
                      className="mr-3.5 text-[13px] font-semibold text-accent"
                    >
                      Editar
                    </button>
                    <Link href={`/cuentas/${cuenta.id}`} className="text-[13px] font-semibold text-ink-tertiary hover:text-ink">
                      Ficha
                    </Link>
                  </td>
                </tr>
                {abierto === cuenta.id && (
                  <tr className="border-t border-border bg-page">
                    <td colSpan={8} className="px-4 py-5">
                      <CuentaForm
                        cuenta={cuenta}
                        bancos={bancos}
                        action={actualizarCuenta}
                        onCancelar={() => setAbierto(null)}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {cuentas.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-ink-tertiary">
                  Todavía no has dado de alta ninguna cuenta.
                </td>
              </tr>
            )}
          </tbody>
          {cuentas.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-border-strong bg-chip/60">
                <td colSpan={6} className="px-4 py-3 text-[13px] font-semibold text-ink">
                  Total
                  {totalIncluidas !== totalTodas && (
                    <span className="ml-1.5 font-normal text-ink-tertiary">
                      (sin las cuentas fuera de informes; con ellas, {formatEUR(totalTodas)})
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-sora text-base font-bold tabular-nums text-ink">
                  {formatEUR(totalIncluidas)}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
