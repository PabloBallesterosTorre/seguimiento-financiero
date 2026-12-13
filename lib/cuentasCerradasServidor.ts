import type { createClient } from "@/lib/supabase/server";
import type { EstadoCierre } from "@/lib/cuentasCerradas";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export type CuentaConCierre = EstadoCierre & {
  id: string;
  nombre: string;
  banco_nombre: string | null;
};

// Fecha de cierre vigente de cada cuenta cerrada: la del último cierre del registro de
// estados. Misma regla que `fecha_cierre_cuenta()` en la base de datos. Si una cuenta
// cerrada no tiene cierre registrado, queda en null (no se inventa).
export async function fechasDeCierre(
  supabase: SupabaseServerClient,
  idsCerradas: string[]
): Promise<Map<string, string>> {
  const fechas = new Map<string, string>();
  if (idsCerradas.length === 0) return fechas;
  const { data } = await supabase
    .from("cuentas_estado_log")
    .select("cuenta_id, accion, fecha, created_at")
    .in("cuenta_id", idsCerradas)
    .order("created_at", { ascending: false });
  for (const fila of data ?? []) {
    const id = fila.cuenta_id as string;
    if (fechas.has(id)) continue;
    if (fila.accion === "cierre") fechas.set(id, fila.fecha as string);
  }
  return fechas;
}

// Añade `fechaCierre` a una lista de cuentas que ya trae `id` y `activa`.
export async function conFechaCierre<T extends { id: string; activa: boolean | null }>(
  supabase: SupabaseServerClient,
  cuentas: T[]
): Promise<(T & EstadoCierre)[]> {
  const fechas = await fechasDeCierre(
    supabase,
    cuentas.filter((c) => c.activa === false).map((c) => c.id)
  );
  return cuentas.map((c) => ({
    ...c,
    activa: c.activa !== false,
    fechaCierre: c.activa === false ? fechas.get(c.id) ?? null : null,
  }));
}

export async function cargarCuentasConCierre(
  supabase: SupabaseServerClient,
  ids: string[]
): Promise<Map<string, CuentaConCierre>> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (unicos.length === 0) return new Map();
  const { data } = await supabase.from("cuentas").select("id, nombre, banco_nombre, activa").in("id", unicos);
  const lista = await conFechaCierre(
    supabase,
    (data ?? []).map((c) => ({
      id: c.id as string,
      nombre: c.nombre as string,
      banco_nombre: (c.banco_nombre as string | null) ?? null,
      activa: c.activa as boolean | null,
    }))
  );
  return new Map(lista.map((c) => [c.id, c as CuentaConCierre]));
}
