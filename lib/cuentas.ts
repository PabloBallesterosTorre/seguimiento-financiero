import { ibanValido, normalizarIban } from "./iban";

// Reglas de la ficha de una cuenta (glosario, puntos 6 y 7). Viven aquí, fuera de la
// acción del servidor, para poder probarlas y para que el formulario y el aviso de
// "fichas incompletas" de la pantalla de Cuentas usen exactamente el mismo criterio.

export type DatosCuenta = {
  // Banco elegido del apartado Bancos. Opcional en el tipo para las comprobaciones que no
  // lo miran; `validarCuenta` lo exige cuando viene en los datos del formulario.
  banco_id?: string | null;
  tipo: string;
  ambito: string;
  iban: string | null;
  sin_iban: boolean;
  otro_propietario: string | null;
  es_remunerada: boolean;
  tipo_interes: number | null;
  // Cada cuánto abona el banco los intereses. La estimación de intereses la usa para saber
  // cuándo empiezan a producir interés (glosario v2, mejora 3).
  periodicidad_pago_interes?: string | null;
};

// Devuelve el primer problema que impide guardar la cuenta, o null si está bien.
export function validarCuenta(c: DatosCuenta): string | null {
  if ("banco_id" in c && !c.banco_id) return "Elige el banco de la cuenta.";
  // Dos tipos de cuenta, y nada más: "conjunta" no es un tipo sino la propiedad (punto 7).
  if (c.tipo !== "corriente" && c.tipo !== "ahorro") {
    return "El tipo de cuenta tiene que ser corriente (a la vista) o de ahorro / remunerada.";
  }
  if (c.ambito !== "personal" && c.ambito !== "conjunto") {
    return "Indica si la cuenta es personal o conjunta.";
  }
  if (!c.sin_iban) {
    if (!c.iban) return "El IBAN es obligatorio. Si la cuenta no tiene IBAN propio (una hucha o subcuenta), márcalo.";
    if (!ibanValido(c.iban)) return "El IBAN no es válido: revisa que no falte ni sobre ningún dígito.";
  }
  if (c.ambito === "conjunto" && !c.otro_propietario?.trim()) {
    return "En una cuenta conjunta hay que indicar el nombre del otro propietario.";
  }
  if (c.es_remunerada && (c.tipo_interes === null || !Number.isFinite(c.tipo_interes) || c.tipo_interes < 0)) {
    return "Una cuenta remunerada necesita su tipo de interés para poder prever los intereses.";
  }
  if (c.es_remunerada && "periodicidad_pago_interes" in c && !c.periodicidad_pago_interes) {
    return "Una cuenta remunerada necesita la periodicidad con la que se pagan los intereses.";
  }
  return null;
}

// Qué le falta a una cuenta que YA existe para cumplir las reglas. A diferencia de
// `validarCuenta`, no bloquea nada: alimenta el aviso de la pantalla de Cuentas, para
// que las cuentas dadas de alta antes de estas reglas se completen sin romperlas.
export function camposPendientesCuenta(c: DatosCuenta): string[] {
  const pendientes: string[] = [];
  if ("banco_id" in c && !c.banco_id) pendientes.push("banco");
  if (c.tipo !== "corriente" && c.tipo !== "ahorro") pendientes.push("tipo (corriente o ahorro)");
  if (!c.sin_iban && !c.iban) pendientes.push("IBAN");
  else if (!c.sin_iban && c.iban && !ibanValido(c.iban)) pendientes.push("IBAN válido");
  if (c.ambito === "conjunto" && !c.otro_propietario?.trim()) pendientes.push("otro propietario");
  if (c.es_remunerada && c.tipo_interes === null) pendientes.push("tipo de interés");
  if (c.es_remunerada && "periodicidad_pago_interes" in c && !c.periodicidad_pago_interes) {
    pendientes.push("periodicidad de pago de intereses");
  }
  return pendientes;
}

export function normalizarIbanOpcional(valor: string | null | undefined): string | null {
  const limpio = normalizarIban(valor ?? "");
  return limpio === "" ? null : limpio;
}

// Un traspaso solo existe entre cuentas con la MISMA propiedad (punto 3). Personal →
// conjunta, o al revés, es un gasto en la de origen y un ingreso en la de destino.
export function mismaPropiedad(a: { ambito?: string | null }, b: { ambito?: string | null }): boolean {
  return (a.ambito ?? "personal") === (b.ambito ?? "personal");
}
