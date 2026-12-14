import Link from "next/link";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import { ordenarCategoriasJerarquia } from "@/lib/categorias";
import { btnPrimaryClass, cardClass, inputClass, labelClass } from "@/components/formStyles";
import { SubirExcel } from "./SubirExcel";

// Glosario v2, mejora 7: exportar los movimientos a Excel, revisarlos fuera de la app y
// volver a subir el archivo para corregir categoría, subcategoría y descripción.
export default async function ExcelMovimientosPage() {
  const supabase = await createClient();
  const [{ data: cuentas }, { data: categorias }] = await Promise.all([
    supabase.from("cuentas").select("id, nombre, banco_nombre, activa").order("nombre"),
    supabase.from("categorias").select("id, nombre, categoria_padre_id").order("nombre"),
  ]);
  // Solo las madres: filtrar por una incluye sus subcategorías.
  const madres = ordenarCategoriasJerarquia(categorias ?? []).filter((c) =>
    (categorias ?? []).some((x) => x.id === c.id && !x.categoria_padre_id)
  );

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <h1 className="font-sora text-[26px] font-bold text-ink">Revisar movimientos en Excel</h1>
          <Link href="/movimientos" className="text-sm font-semibold text-ink-tertiary hover:text-ink">
            ← Volver a movimientos
          </Link>
        </div>

        <section className={`${cardClass} space-y-4`}>
          <div>
            <h2 className="font-sora text-base font-semibold text-ink">1. Exportar</h2>
            <p className="text-[13px] text-ink-tertiary">
              Deja los filtros vacíos para exportar todos los movimientos, o elige solo los que quieras revisar.
            </p>
          </div>
          <form action="/movimientos/excel/exportar" method="get" className="grid gap-4 sm:grid-cols-5">
            <label>
              <span className={labelClass}>Cuenta</span>
              <select name="cuenta" defaultValue="" className={inputClass}>
                <option value="">Todas</option>
                {(cuentas ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.banco_nombre ? `${c.banco_nombre} — ${c.nombre}` : c.nombre}
                    {c.activa === false ? " (cerrada)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={labelClass}>Categoría</span>
              <select name="categoria" defaultValue="" className={inputClass}>
                <option value="">Todas</option>
                {madres.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={labelClass}>Desde</span>
              <input type="date" name="desde" className={inputClass} />
            </label>
            <label>
              <span className={labelClass}>Hasta</span>
              <input type="date" name="hasta" className={inputClass} />
            </label>
            <label>
              <span className={labelClass}>Tipo</span>
              <select name="tipo" defaultValue="" className={inputClass}>
                <option value="">Todos</option>
                <option value="ingreso">Ingreso</option>
                <option value="gasto">Gasto</option>
                <option value="traspaso">Traspaso</option>
                <option value="inversion">Inversión</option>
              </select>
            </label>
            <div className="sm:col-span-5">
              <button type="submit" className={btnPrimaryClass}>
                Descargar Excel
              </button>
            </div>
          </form>
        </section>

        <section className={`${cardClass} space-y-4`}>
          <div>
            <h2 className="font-sora text-base font-semibold text-ink">2. Volver a subirlo</h2>
            <p className="text-[13px] text-ink-tertiary">
              Solo se cambian la <strong>categoría</strong>, la <strong>subcategoría</strong> y la{" "}
              <strong>descripción</strong> de movimientos que ya existen. No se crean ni se borran movimientos, y lo
              que cambies en la fecha, la cuenta, el tipo o el importe no se aplica. No toques la columna ID. Antes de
              aplicar verás un resumen de los cambios, y se guarda el estado anterior de cada movimiento.
            </p>
          </div>
          <SubirExcel />
        </section>
      </main>
    </>
  );
}
