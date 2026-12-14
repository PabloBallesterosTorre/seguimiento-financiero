import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import { leerTodas } from "@/lib/supabase/leerTodas";
import {
  crearCategoria,
  actualizarCategoria,
  eliminarCategoria,
  obtenerMovimientosDeCategoria,
  crearCategoriasSugeridas,
} from "./actions";
import { CategoriasClient } from "./CategoriasClient";
import { obtenerConfiguracion, obtenerOpcionesMesFinanciero } from "@/lib/configuracion";
import { leerReparto } from "@/lib/repartoServidor";
import { resolverApartados } from "@/lib/reparto";
import { mesDe, descripcionMes } from "@/lib/mesFinanciero";

export default async function CategoriasPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: categorias }, config, { data: movimientos }, { data: cuentas }, reparto] = await Promise.all([
    supabase
      .from("categorias")
      .select(
        "id, nombre, categoria_padre_id, es_categoria_inversion, bloque, no_se_repite, importe_fijo, tipo_importe_fijo, mes_importe_fijo, cuenta_importe_fijo_id"
      )
      .order("nombre"),
    user ? obtenerConfiguracion(supabase, user.id) : null,
    leerTodas(() => supabase.from("movimientos").select("id, categoria_id, subcategoria_id, fecha, importe, tipo")),
    supabase.from("cuentas").select("id, nombre, banco_nombre, activa").order("nombre"),
    leerReparto(supabase),
  ]);

  // Cuántos movimientos usa cada categoría. Con 46 categorías es la diferencia entre poder
  // limpiarlas o no: sin este dato no hay forma de saber cuáles están muertas (auditoría de
  // diseño, tanda 11). Una subcategoría cuenta también para su padre, que es como se leen
  // los informes.
  const usos = new Map<string, number>();
  const sumar = (id: string | null) => {
    if (id) usos.set(id, (usos.get(id) ?? 0) + 1);
  };
  const padreDe = new Map((categorias ?? []).map((c) => [c.id, c.categoria_padre_id as string | null]));
  for (const m of movimientos ?? []) {
    sumar(m.categoria_id);
    sumar(m.subcategoria_id);
    const padre = m.categoria_id ? padreDe.get(m.categoria_id) : null;
    if (padre) sumar(padre);
  }

  // Glosario v2, mejora 6: el neto de cada categoría en el periodo en curso (de nómina a
  // nómina si está activado) y el apartado del reparto con el que cuenta.
  const opcionesMes = config
    ? await obtenerOpcionesMesFinanciero(supabase, config)
    : { activo: false, diaCorte: 25, anclas: [] };
  const hoy = new Date().toISOString().slice(0, 10);
  const mesActual = mesDe(hoy, opcionesMes);
  const netos = new Map<string, number>();
  const sumarNeto = (id: string | null, importe: number) => {
    if (id) netos.set(id, (netos.get(id) ?? 0) + importe);
  };
  for (const m of movimientos ?? []) {
    if (m.tipo !== "gasto" && m.tipo !== "ingreso") continue;
    if (!m.fecha || m.fecha > hoy || mesDe(m.fecha, opcionesMes) !== mesActual) continue;
    const importe = Number(m.importe);
    sumarNeto(m.categoria_id, importe);
    sumarNeto(m.subcategoria_id, importe);
    const padre = m.categoria_id ? padreDe.get(m.categoria_id) : null;
    if (padre) sumarNeto(padre, importe);
  }
  const nombreApartado = new Map(reparto.apartados.map((a) => [a.id, a.nombre]));
  const apartadoDeCategoria = resolverApartados(reparto.categorias);
  const apartados: Record<string, string> = {};
  for (const c of categorias ?? []) {
    const id = apartadoDeCategoria(c.id);
    const nombre = id ? nombreApartado.get(id) : undefined;
    if (nombre) apartados[c.id] = nombre;
  }
  const [year, month] = mesActual.split("-").map(Number);
  const periodo = opcionesMes.activo
    ? descripcionMes(year, month, opcionesMes)
    : `de ${new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1))}`;

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
        <h1 className="font-sora text-[26px] font-bold text-ink">Categorías</h1>

        <CategoriasClient
          categorias={categorias ?? []}
          crearCategoria={crearCategoria}
          actualizarCategoria={actualizarCategoria}
          eliminarCategoria={eliminarCategoria}
          crearCategoriasSugeridas={crearCategoriasSugeridas}
          obtenerMovimientosDeCategoria={obtenerMovimientosDeCategoria}
          usos={Object.fromEntries(usos)}
          netos={Object.fromEntries(netos)}
          apartados={reparto.apartados.length > 0 ? apartados : null}
          periodo={periodo}
          // Glosario v2, mejora 2: las cuentas cerradas no salen en los selectores.
          cuentas={(cuentas ?? [])
            .filter((c) => c.activa !== false)
            .map((c) => ({
              id: c.id,
              label: `${c.banco_nombre} — ${c.nombre}`,
            }))}
          moneda={config?.moneda_base ?? "EUR"}
        />
      </main>
    </>
  );
}
