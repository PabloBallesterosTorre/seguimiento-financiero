import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import { leerBancos } from "@/lib/bancos";
import { actualizarBanco, crearBanco } from "./actions";
import { BancosClient } from "./BancosClient";

export default async function BancosPage() {
  const supabase = await createClient();
  const [bancos, { data: cuentas }] = await Promise.all([
    leerBancos(supabase),
    supabase.from("cuentas").select("id, banco_id, activa"),
  ]);

  const cuentasPorBanco: Record<string, number> = {};
  for (const c of cuentas ?? []) {
    if (c.banco_id) cuentasPorBanco[c.banco_id] = (cuentasPorBanco[c.banco_id] ?? 0) + 1;
  }

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
        <div>
          <h1 className="font-sora text-[26px] font-bold text-ink">Bancos</h1>
          <p className="mt-1.5 max-w-3xl text-sm text-ink-secondary">
            Elige un banco para crear una cuenta en él. Los bancos del catálogo vienen con su logo y no se
            pueden editar; los tuyos sí. Los bancos no se eliminan.
          </p>
        </div>
        <BancosClient
          bancos={bancos}
          cuentasPorBanco={cuentasPorBanco}
          crearBanco={crearBanco}
          actualizarBanco={actualizarBanco}
        />
      </main>
    </>
  );
}
