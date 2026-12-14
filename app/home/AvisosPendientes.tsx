import Link from "next/link";

// Glosario v2, mejora 6: la Home avisa de lo que queda por revisar para que los números del
// mes sean fiables. Sin nada pendiente no se pinta nada.
export function AvisosPendientes({ sinCategoria, traspasos }: { sinCategoria: number; traspasos: number }) {
  if (sinCategoria === 0 && traspasos === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-card border border-warning/40 bg-warning/10 px-5 py-3.5 text-[13px] text-ink">
      <span className="font-semibold">Pendiente de revisar:</span>
      {sinCategoria > 0 && (
        <Link href="/movimientos" className="underline underline-offset-2 hover:text-ink-secondary">
          {sinCategoria} {sinCategoria === 1 ? "movimiento sin categoría" : "movimientos sin categoría"}
        </Link>
      )}
      {traspasos > 0 && (
        <Link href="/movimientos" className="underline underline-offset-2 hover:text-ink-secondary">
          {traspasos} {traspasos === 1 ? "posible traspaso" : "posibles traspasos"} por confirmar
        </Link>
      )}
    </div>
  );
}
