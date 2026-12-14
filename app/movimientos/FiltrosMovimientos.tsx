import Link from "next/link";
import type { FiltrosMovimientos as Filtros } from "@/lib/filtrosMovimientos";

const campo = "rounded-btn border border-border-strong bg-field px-2.5 py-1.5 text-[13px] text-ink";

// Formulario GET: los filtros viven en la URL, así que se pueden guardar o compartir y
// "Ver más" los conserva.
export function FiltrosMovimientos({
  filtros,
  hayFiltros,
  cuentas,
  categorias,
}: {
  filtros: Filtros;
  hayFiltros: boolean;
  cuentas: { id: string; label: string }[];
  categorias: { id: string; label: string }[];
}) {
  return (
    <form method="get" action="/movimientos" className="flex flex-wrap items-end gap-2.5 text-[13px]">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-ink-secondary">Cuenta</span>
        <select name="cuenta" defaultValue={filtros.cuenta ?? ""} className={campo}>
          <option value="">Todas</option>
          {cuentas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-ink-secondary">Categoría</span>
        <select name="categoria" defaultValue={filtros.categoria ?? ""} className={campo}>
          <option value="">Todas</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-ink-secondary">Desde</span>
        <input type="date" name="desde" defaultValue={filtros.desde ?? ""} className={campo} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-ink-secondary">Hasta</span>
        <input type="date" name="hasta" defaultValue={filtros.hasta ?? ""} className={campo} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-ink-secondary">Tipo</span>
        <select name="tipo" defaultValue={filtros.tipo ?? ""} className={campo}>
          <option value="">Todos</option>
          <option value="ingreso">Ingreso</option>
          <option value="gasto">Gasto</option>
          <option value="traspaso">Traspaso</option>
          <option value="inversion">Inversión</option>
        </select>
      </label>
      <button
        type="submit"
        className="rounded-btn bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-on-ink hover:bg-ink/90"
      >
        Filtrar
      </button>
      {hayFiltros && (
        <Link href="/movimientos" className="px-1 py-1.5 font-semibold text-accent hover:underline">
          Quitar filtros
        </Link>
      )}
    </form>
  );
}
