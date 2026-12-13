"use client";

import { useRef, useState } from "react";
import { cuentaVisibleEnSelector } from "@/lib/cuentasCerradas";
import { sugerirCategoria, type ReglaCategorizacion } from "@/lib/categorizacion";
import type { CategoriaJerarquica } from "@/lib/categorias";
import { inputClass, labelClass, btnPrimaryClass } from "@/components/formStyles";

// `activa` y `fechaCierre` (glosario v2, mejora 2): una cuenta cerrada solo se ofrece si la
// fecha del movimiento es igual o anterior a su cierre, y se marca «cerrada».
type Cuenta = { id: string; nombre: string; banco_nombre: string; activa?: boolean; fechaCierre?: string | null };

export function MovimientoForm({
  action,
  cuentas,
  categorias,
  reglas,
  hoy,
  inmuebles = [],
}: {
  action: (formData: FormData) => void;
  cuentas: Cuenta[];
  categorias: CategoriaJerarquica[];
  reglas: ReglaCategorizacion[];
  hoy: string;
  inmuebles?: { id: string; nombre: string }[];
}) {
  const categoriaRef = useRef<HTMLSelectElement>(null);
  const [fecha, setFecha] = useState(hoy);
  const visibles = cuentas.filter((c) =>
    cuentaVisibleEnSelector({ id: c.id, activa: c.activa !== false, fechaCierre: c.fechaCierre ?? null }, { fecha })
  );

  function onDescripcionChange(descripcion: string) {
    const sugerida = sugerirCategoria(descripcion, reglas);
    if (sugerida && categoriaRef.current) {
      categoriaRef.current.value = sugerida;
    }
  }

  return (
    <form action={action} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <label className={labelClass}>Fecha</label>
        <input
          name="fecha"
          type="date"
          required
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <label className={labelClass}>Cuenta</label>
        <select name="cuenta_id" required className={inputClass}>
          {visibles.map((cuenta) => (
            <option key={cuenta.id} value={cuenta.id}>
              {cuenta.banco_nombre} — {cuenta.nombre}
              {cuenta.activa === false ? " (cerrada)" : ""}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelClass}>Tipo</label>
        <select name="tipo" className={inputClass}>
          <option value="gasto">Gasto</option>
          <option value="ingreso">Ingreso</option>
        </select>
      </div>
      <div>
        <label className={labelClass}>Importe</label>
        <input name="importe" type="number" step="0.01" min="0" required placeholder="0.00" className={inputClass} />
      </div>
      <div>
        <label className={labelClass}>Categoría</label>
        <select ref={categoriaRef} name="categoria_id" defaultValue="" className={inputClass}>
          <option value="">Sin categoría</option>
          {categorias.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelClass}>Descripción</label>
        <input
          name="descripcion"
          required
          placeholder="Mercadona"
          onChange={(e) => onDescripcionChange(e.target.value)}
          className={inputClass}
        />
        <p className="mt-1.5 text-xs text-ink-tertiary">
          La categoría se sugiere sola si ya has categorizado algo parecido antes.
        </p>
      </div>
      {/* Tanda 18: solo aparece si hay algún inmueble dado de alta. */}
      {inmuebles.length > 0 && (
        <div>
          <label className={labelClass}>Inmueble</label>
          <select name="inmueble_id" defaultValue="" className={inputClass}>
            <option value="">Ninguno</option>
            {inmuebles.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nombre}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="sm:col-span-3">
        <button type="submit" className={btnPrimaryClass}>
          Añadir movimiento
        </button>
      </div>
    </form>
  );
}
