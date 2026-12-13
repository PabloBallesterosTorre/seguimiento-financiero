// Glosario v2, mejora 2: qué admite una cuenta cerrada según la fecha.
//
// La fecha de cierre vigente es la del último cierre del registro de estados
// (`cuentas_estado_log`) mientras la cuenta sigue cerrada; `fecha_cierre_cuenta()` en la
// base de datos aplica la misma regla y es quien manda. Este módulo solo la usa para
// decidir qué enseñar y qué avisar antes de escribir.
//
// - Cuenta abierta: todo vale.
// - Fecha posterior al cierre (o sin fecha): error, hay que reabrir la cuenta.
// - Fecha igual o anterior al cierre: se guarda, con aviso.
// - Cuenta cerrada sin fecha de cierre registrada (cerrada antes de que existiera el
//   registro): no se inventa la fecha, así que se rechaza todo hasta que se confirme.

export type EstadoCierre = {
  activa: boolean;
  // Fecha (AAAA-MM-DD) del último cierre, o null si está abierta o no consta.
  fechaCierre: string | null;
};

export type ClasificacionFecha = "abierta" | "antes_del_cierre" | "despues_del_cierre" | "cierre_desconocido";

export function clasificarFecha(cuenta: EstadoCierre, fecha: string | null | undefined): ClasificacionFecha {
  if (cuenta.activa) return "abierta";
  if (!cuenta.fechaCierre) return "cierre_desconocido";
  if (!fecha) return "despues_del_cierre";
  return fecha <= cuenta.fechaCierre ? "antes_del_cierre" : "despues_del_cierre";
}

// AAAA-MM-DD → DD/MM/AAAA, sin pasar por Date (evita desfases de zona horaria).
export function fechaLegible(fecha: string): string {
  const [a, m, d] = fecha.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

// Selectores (glosario v2): una cuenta cerrada solo aparece en el selector de un movimiento
// nuevo o de una importación si la fecha del movimiento es igual o anterior a su cierre. Sin
// fecha todavía, no aparece. En el resto de selectores no aparece nunca (fecha = undefined),
// salvo la que ya esté elegida, para no perder el dato al editar.
export function cuentaVisibleEnSelector(
  cuenta: EstadoCierre & { id: string },
  opciones: { fecha?: string | null; seleccionada?: string | null } = {}
): boolean {
  if (cuenta.activa) return true;
  if (opciones.seleccionada && opciones.seleccionada === cuenta.id) return true;
  return clasificarFecha(cuenta, opciones.fecha ?? null) === "antes_del_cierre";
}

export type NombreCuenta = { banco_nombre?: string | null; nombre: string };

export function nombreCuenta(c: NombreCuenta): string {
  return c.banco_nombre ? `${c.banco_nombre} — ${c.nombre}` : c.nombre;
}

// Mensaje de rechazo, o null si la fecha se admite. `que` va en plural: "movimientos",
// "traspasos", "apuntes".
export function motivoRechazo(
  cuenta: EstadoCierre & NombreCuenta,
  fecha: string | null | undefined,
  que: string
): string | null {
  const c = clasificarFecha(cuenta, fecha);
  if (c === "cierre_desconocido") {
    return `La cuenta ${nombreCuenta(cuenta)} está cerrada y no consta su fecha de cierre: no admite ${que}. Si es correcto, reábrela.`;
  }
  if (c === "despues_del_cierre") {
    return `La cuenta ${nombreCuenta(cuenta)} está cerrada desde el ${fechaLegible(cuenta.fechaCierre!)}: no admite ${que} con fecha posterior al cierre. Si es correcto, reábrela.`;
  }
  return null;
}

// Motivo corto para la lista de filas rechazadas de una importación.
export function motivoRechazoCorto(cuenta: EstadoCierre, fecha: string | null | undefined): string | null {
  const c = clasificarFecha(cuenta, fecha);
  if (c === "cierre_desconocido") return "cuenta cerrada sin fecha de cierre registrada: reábrela para importarlo";
  if (c === "despues_del_cierre") return "cuenta cerrada: reábrela para importarlo";
  return null;
}
