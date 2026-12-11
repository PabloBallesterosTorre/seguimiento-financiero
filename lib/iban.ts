// IBAN de las cuentas (glosario, punto 6): obligatorio en la ficha de cualquier cuenta
// bancaria, porque sin él la app no puede reconocer los traspasos entre tus cuentas.
//
// La validación es la estándar (ISO 13616): longitud por país y dígito de control módulo
// 97. Así un IBAN con un dígito mal tecleado se detecta al guardar, en vez de dejar una
// cuenta que nunca casará con nada al importar.

// Longitud del IBAN por país. Solo los países del área SEPA más habituales; uno que no
// esté aquí se valida solo con el módulo 97 y una longitud razonable.
const LONGITUD_POR_PAIS: Record<string, number> = {
  AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24,
  FI: 18, FR: 27, GB: 22, GI: 23, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21,
  LT: 20, LU: 20, LV: 21, MC: 27, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24,
  SI: 19, SK: 24, SM: 27,
};

export function normalizarIban(valor: string): string {
  return valor.replace(/\s+/g, "").toUpperCase();
}

export function ibanValido(valor: string): boolean {
  const iban = normalizarIban(valor);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const longitud = LONGITUD_POR_PAIS[iban.slice(0, 2)];
  if (longitud !== undefined && iban.length !== longitud) return false;

  // Se mueven los 4 primeros caracteres al final, las letras pasan a números (A=10…Z=35)
  // y el resultado módulo 97 tiene que dar 1. Se hace por trozos para no salirse de la
  // precisión de un número de JavaScript.
  const reordenado = iban.slice(4) + iban.slice(0, 4);
  let resto = 0;
  for (const caracter of reordenado) {
    const digitos = /[A-Z]/.test(caracter) ? String(caracter.charCodeAt(0) - 55) : caracter;
    for (const d of digitos) resto = (resto * 10 + Number(d)) % 97;
  }
  return resto === 1;
}

// Para mostrarlo: grupos de cuatro, como lo imprimen los bancos.
export function formatearIban(valor: string): string {
  return normalizarIban(valor).replace(/(.{4})/g, "$1 ").trim();
}
