import type { createClient } from "@/lib/supabase/server";
import type { CategoriaExcel, MovimientoExcel } from "@/lib/edicionExcel";

type Cliente = Awaited<ReturnType<typeof createClient>>;

const SELECT = "id, fecha, tipo, importe, descripcion, categoria_id, subcategoria_id, cuentas!cuenta_id(nombre, banco_nombre)";

type Fila = {
  id: string;
  fecha: string;
  tipo: string;
  importe: number | string;
  descripcion: string | null;
  categoria_id: string | null;
  subcategoria_id: string | null;
  cuentas: { nombre: string; banco_nombre: string | null } | null;
};

export function aMovimientoExcel(f: Fila): MovimientoExcel {
  return {
    id: f.id,
    fecha: f.fecha,
    cuenta: f.cuentas ? (f.cuentas.banco_nombre ? `${f.cuentas.banco_nombre} — ${f.cuentas.nombre}` : f.cuentas.nombre) : "",
    tipo: f.tipo,
    importe: Number(f.importe),
    descripcion: f.descripcion ?? "",
    categoria_id: f.categoria_id,
    subcategoria_id: f.subcategoria_id,
  };
}

export const SELECT_MOVIMIENTO_EXCEL = SELECT;

export async function leerCategoriasExcel(supabase: Cliente): Promise<CategoriaExcel[]> {
  const { data } = await supabase.from("categorias").select("id, nombre, categoria_padre_id").throwOnError();
  return (data ?? []) as CategoriaExcel[];
}

// Los movimientos del usuario con esos ID (RLS: nunca los de otro). Por tandas: una lista de
// ids larga no cabe en la URL de PostgREST.
export async function leerMovimientosPorId(supabase: Cliente, ids: string[]): Promise<MovimientoExcel[]> {
  const validos = [...new Set(ids)].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const resultado: MovimientoExcel[] = [];
  for (let i = 0; i < validos.length; i += 150) {
    const { data } = await supabase
      .from("movimientos")
      .select(SELECT)
      .in("id", validos.slice(i, i + 150))
      .throwOnError();
    resultado.push(...((data ?? []) as unknown as Fila[]).map(aMovimientoExcel));
  }
  return resultado;
}
