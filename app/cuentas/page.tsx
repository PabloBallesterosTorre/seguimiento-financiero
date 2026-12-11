import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import { leerTodas } from "@/lib/supabase/leerTodas";
import { obtenerConfiguracion } from "@/lib/configuracion";
import { obtenerOrdenTabla } from "@/lib/ordenTabla";
import {
  crearCuenta,
  actualizarCuenta,
  recalcularSaldoCuenta,
  alternarExclusionInformes,
} from "./actions";
import { CuentasClient } from "./CuentasClient";
import { diagnosticarSaldos } from "@/lib/saldos";
import { leerBancos } from "@/lib/bancos";

export default async function CuentasPage({
  searchParams,
}: {
  searchParams: Promise<{ nueva?: string; banco?: string }>;
}) {
  const { nueva, banco } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: cuentas }, config, ordenInicial, { data: movimientos }, bancos] = await Promise.all([
    supabase.from("cuentas").select("*").order("created_at", { ascending: true }),
    user ? obtenerConfiguracion(supabase, user.id) : null,
    user ? obtenerOrdenTabla(supabase, user.id, "cuentas") : null,
    leerTodas(() => supabase.from("movimientos").select("id, cuenta_id, importe")),
    leerBancos(supabase),
  ]);

  // El saldo guardado debería ser siempre saldo_inicial + suma de movimientos. Se
  // comprueba en cada carga de esta pantalla para que un descuadre se vea en cuanto
  // aparece, en vez de propagarse en silencio al patrimonio y a los informes.
  const desfases = diagnosticarSaldos(
    (cuentas ?? []).map((c) => ({
      id: c.id,
      saldo_actual: Number(c.saldo_actual),
      saldo_inicial: Number(c.saldo_inicial ?? 0),
    })),
    (movimientos ?? []).map((m) => ({ cuenta_id: m.cuenta_id, importe: Number(m.importe) }))
  );

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
        <h1 className="font-sora text-[26px] font-bold text-ink">Cuentas</h1>

        <CuentasClient
          cuentas={cuentas ?? []}
          moneda={config?.moneda_base ?? "EUR"}
          crearCuenta={crearCuenta}
          actualizarCuenta={actualizarCuenta}
          bancos={bancos}
          abrirNueva={nueva === "1"}
          bancoInicial={banco ?? null}
          recalcularSaldoCuenta={recalcularSaldoCuenta}
          alternarExclusionInformes={alternarExclusionInformes}
          cuentasExcluidas={config?.cuentas_excluidas_informes ?? []}
          desfases={Object.fromEntries(desfases)}
          ordenInicial={ordenInicial}
        />
      </main>
    </>
  );
}
