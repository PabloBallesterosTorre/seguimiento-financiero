import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { LogoBanco } from "@/components/LogoBanco";
import { cardClass, tableWrapClass } from "@/components/formStyles";
import { createClient } from "@/lib/supabase/server";
import { leerBancos } from "@/lib/bancos";
import { camposPendientesCuenta } from "@/lib/cuentas";
import { formatMoneda, formatPorcentaje } from "@/lib/formato";
import { formatearIban } from "@/lib/iban";
import { proyectar } from "@/lib/proyeccion";
import { leerDatosProyeccion } from "@/lib/proyeccionDatos";
import { cambiarEstadoCuenta, marcarCuentaCaprichos } from "../actions";
import { CaprichosCuenta } from "./CaprichosCuenta";
import { EstadoCuenta } from "./EstadoCuenta";
import { fechaLegible } from "@/lib/cuentasCerradas";

const PERIODICIDADES: Record<string, string> = {
  diaria: "diaria",
  semanal: "semanal",
  mensual: "mensual",
  trimestral: "trimestral",
  anual: "anual",
};

function nombreMes(mes: string) {
  const [y, m] = mes.split("-").map(Number);
  const texto = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1))
  );
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-tertiary">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-ink">{children}</dd>
    </div>
  );
}

export default async function CuentaFichaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: cuenta } = await supabase.from("cuentas").select("*").eq("id", id).maybeSingle();
  if (!cuenta) notFound();

  const hoy = new Date().toISOString().slice(0, 10);
  const [bancos, { data: deudas }, { data: registroEstados }, { data: sesion }] = await Promise.all([
    leerBancos(supabase),
    supabase.from("deudas").select("id, nombre").eq("cuenta_id", id),
    // Glosario v2, mejora 2: registro de cierres y aperturas (solo lectura; no se edita ni
    // se borra desde la app). Lo escribe la base de datos al cambiar el estado.
    supabase
      .from("cuentas_estado_log")
      .select("id, accion, fecha, realizado_por, created_at")
      .eq("cuenta_id", id)
      .order("created_at", { ascending: false }),
    supabase.auth.getUser(),
  ]);
  const usuarioActual = sesion?.user?.id ?? null;
  // Fecha de cierre vigente: la del último cierre mientras la cuenta sigue cerrada.
  const ultimoRegistro = (registroEstados ?? [])[0];
  const fechaCierre =
    !cuenta.activa && ultimoRegistro?.accion === "cierre" ? (ultimoRegistro.fecha as string) : null;
  const banco = bancos.find((b) => b.id === cuenta.banco_id);
  const abierta = Boolean(cuenta.activa);
  const formatEUR = (v: number) => formatMoneda(v, cuenta.moneda ?? "EUR");

  // Estimación de intereses mes a mes (glosario v2, mejora 3): sale del mismo cálculo que la
  // previsión, con el saldo previsto de la cuenta (movimientos esperados e intereses ya
  // abonados). En la ficha se ven los 12 primeros meses.
  const pendientes = camposPendientesCuenta({
    tipo: cuenta.tipo,
    ambito: cuenta.ambito ?? "personal",
    iban: cuenta.iban,
    sin_iban: cuenta.sin_iban ?? false,
    otro_propietario: cuenta.otro_propietario ?? null,
    es_remunerada: cuenta.es_remunerada,
    tipo_interes: cuenta.tipo_interes === null ? null : Number(cuenta.tipo_interes),
    periodicidad_pago_interes: cuenta.periodicidad_pago_interes ?? null,
  });
  const faltanDatosInteres =
    cuenta.es_remunerada && (cuenta.tipo_interes === null || !cuenta.periodicidad_pago_interes);
  const estimar = abierta && cuenta.es_remunerada && !faltanDatosInteres;
  const estimacion = estimar
    ? (proyectar({ ...(await leerDatosProyeccion(supabase, hoy)), meses: 12 }).interesesPorCuenta[id] ?? [])
    : [];
  const totalDevengado = estimacion.reduce((s, m) => s + m.devengado, 0);

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
        <Link href="/cuentas" className="text-sm font-semibold text-ink-tertiary hover:text-ink">
          ← Volver a cuentas
        </Link>

        <div className="flex flex-wrap items-center gap-4">
          <LogoBanco nombre={cuenta.banco_nombre ?? ""} url={banco?.logoUrl ?? null} tamano={52} />
          <div>
            <h1 className="font-sora text-[26px] font-bold text-ink">
              {cuenta.banco_nombre} — {cuenta.nombre}
            </h1>
            <span
              className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                abierta ? "bg-success/10 text-success" : "bg-chip text-ink-tertiary"
              }`}
            >
              {abierta ? "Abierta" : "Cerrada"}
            </span>
          </div>
        </div>

        <section className={cardClass}>
          <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <Dato label="Saldo">{formatEUR(Number(cuenta.saldo_actual))}</Dato>
            <Dato label="Tipo">{cuenta.tipo === "ahorro" ? "Ahorro / remunerada" : "Corriente (a la vista)"}</Dato>
            <Dato label="Propiedad">
              {cuenta.ambito === "conjunto" ? `Conjunta${cuenta.otro_propietario ? ` con ${cuenta.otro_propietario}` : ""}` : "Personal"}
            </Dato>
            <Dato label="IBAN">{cuenta.iban ? formatearIban(cuenta.iban) : cuenta.sin_iban ? "Sin IBAN propio" : "—"}</Dato>
            {cuenta.es_remunerada && (
              <>
                <Dato label="Tipo de interés (TIN anual)">
                  {cuenta.tipo_interes === null ? "—" : formatPorcentaje(Number(cuenta.tipo_interes), { decimales: 2 })}
                </Dato>
                <Dato label="Pago de intereses">
                  {cuenta.periodicidad_pago_interes ? PERIODICIDADES[cuenta.periodicidad_pago_interes] ?? cuenta.periodicidad_pago_interes : "—"}
                </Dato>
              </>
            )}
            {(deudas ?? []).length > 0 && (
              <Dato label="Cuenta de pago de">
                {(deudas ?? []).map((d, i) => (
                  <span key={d.id}>
                    {i > 0 && ", "}
                    <Link href={`/deudas/${d.id}`} className="text-accent hover:underline">
                      {d.nombre}
                    </Link>
                  </span>
                ))}
              </Dato>
            )}
          </dl>
          {pendientes.length > 0 && (
            <p className="mt-5 rounded-btn bg-forecast/10 px-3 py-2.5 text-[13px] text-ink-secondary">
              Ficha incompleta: falta {pendientes.join(", ")}. Complétala desde{" "}
              <Link href="/cuentas" className="font-semibold text-accent">
                Cuentas → Editar
              </Link>
              .
            </p>
          )}
        </section>

        <section className={cardClass}>
          <h2 className="font-sora text-base font-semibold text-ink">Estado</h2>
          <p className="mt-1.5 mb-4 max-w-3xl text-[13px] text-ink-secondary">
            {abierta
              ? "Para cerrarla, su saldo tiene que estar a cero y no puede ser la cuenta de pago de ninguna deuda (cámbiala antes en la ficha de la deuda). Las cuentas no se eliminan."
              : fechaCierre
                ? `Cerrada desde el ${fechaLegible(fechaCierre)}. Solo admite movimientos, traspasos y apuntes con fecha igual o anterior al cierre (con aviso); para fechas posteriores, reábrela. No sale en los selectores ni en la lista de cuentas abiertas.`
                : "Cerrada antes de que existiera el registro de estados, así que no consta su fecha de cierre: no admite movimientos, traspasos ni apuntes de ninguna fecha. Si necesitas registrar alguno, reábrela."}
          </p>
          <EstadoCuenta id={id} abierta={abierta} action={cambiarEstadoCuenta} />
          <div className="mt-5">
            <h3 className="text-[13px] font-semibold text-ink">Historial de estado</h3>
            {(registroEstados ?? []).length === 0 ? (
              <p className="mt-1.5 text-[13px] text-ink-tertiary">
                Sin cambios registrados. El registro empieza con esta versión; los cambios anteriores no se reconstruyen.
              </p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-[13px] text-ink-secondary">
                {(registroEstados ?? []).map((r) => (
                  <li key={r.id as string}>
                    <span className="font-semibold text-ink">{r.accion === "cierre" ? "Cierre" : "Apertura"}</span> ·{" "}
                    {fechaLegible(r.fecha as string)} ·{" "}
                    {r.realizado_por && r.realizado_por === usuarioActual ? "por ti" : r.realizado_por ? "por otro usuario" : "por el sistema"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className={cardClass}>
          <h2 className="font-sora text-base font-semibold text-ink">Caprichos</h2>
          <p className="mt-1.5 mb-4 max-w-3xl text-[13px] text-ink-secondary">
            {cuenta.es_caprichos
              ? `Es una cuenta de caprichos: su saldo forma parte del fondo de tus metas de compra ${(cuenta.ambito ?? "personal") === "conjunto" ? "conjuntas" : "personales"}, y lo que traspasas a ella cuenta para el objetivo del apartado de metas.`
              : "Marca esta cuenta si la usas solo para el dinero de tus metas de compra. Puedes marcar varias; su saldo es el fondo con el que se compran las metas de su misma propiedad."}
          </p>
          <CaprichosCuenta id={id} esCaprichos={Boolean(cuenta.es_caprichos)} abierta={abierta} action={marcarCuentaCaprichos} />
        </section>

        {cuenta.es_remunerada && (
          <section className="space-y-3">
            <h2 className="font-sora text-base font-semibold text-ink">Estimación de intereses</h2>
            {!abierta ? (
              <p className="text-[13px] text-ink-tertiary">La cuenta está cerrada: no genera intereses.</p>
            ) : faltanDatosInteres ? (
              <p className="rounded-btn bg-forecast/10 px-3 py-2.5 text-[13px] text-ink-secondary">
                Para estimar los intereses falta el tipo de interés o la periodicidad de pago. Complétalos en Cuentas → Editar.
              </p>
            ) : (
              <>
                <p className="max-w-3xl text-[13px] text-ink-secondary">
                  Mes a mes, sobre el saldo previsto de la cuenta: el actual más los movimientos que la previsión
                  espera en ella y los intereses ya abonados (interés compuesto). Se usa el tipo vigente de la ficha
                  para todos los meses. Es una estimación: no es un ingreso hasta que el dinero llega a la cuenta.
                </p>
                <div className={tableWrapClass}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-ink-tertiary">
                        <th className="px-4 py-3 font-semibold">Mes</th>
                        <th className="px-4 py-3 text-right font-semibold">Saldo previsto</th>
                        <th className="px-4 py-3 text-right font-semibold">Interés del mes</th>
                        <th className="px-4 py-3 text-right font-semibold">Abonado en la cuenta</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estimacion.map((m) => (
                        <tr key={m.mes} className="border-t border-border">
                          <td className="px-4 py-3 text-ink">{nombreMes(m.mes)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">{formatEUR(m.saldo)}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{formatEUR(m.devengado)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                            {m.abonado > 0 ? formatEUR(m.abonado) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-border-strong bg-chip/60">
                        <td className="px-4 py-3 text-[13px] font-semibold text-ink">Total 12 meses</td>
                        <td />
                        <td className="px-4 py-3 text-right font-sora font-bold tabular-nums text-ink">{formatEUR(totalDevengado)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </>
  );
}
