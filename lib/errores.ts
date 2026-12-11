// Mensaje que se puede enseñar al usuario a partir de un error de Supabase.
//
// Las reglas que la base de datos hace cumplir (cuenta cerrada, propiedad que no coincide,
// bancos y cuentas que no se borran… glosario v2) lanzan una excepción con código P0001 y
// un mensaje ya redactado para el usuario. Cualquier otro error se sustituye por un texto
// genérico, para no enseñar detalles internos de la base de datos.
export function mensajeParaUsuario(error: unknown, generico = "No se ha podido guardar."): string {
  if (error && typeof error === "object") {
    const e = error as { code?: unknown; message?: unknown };
    if (e.code === "P0001" && typeof e.message === "string" && e.message.trim()) return e.message;
  }
  return generico;
}
