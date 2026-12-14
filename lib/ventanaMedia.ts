// Ventana de la media de la previsión (glosario v2, mejora 4; decisión de Pablo, 14-12-2026).
//
// La media no usa nunca nada anterior a la fecha de inicio (la nómina del 28-08-2026 para
// Pablo): antes hay meses sin movimientos o con muchos sin categoría. Desde ahí coge los
// meses COMPLETOS de nómina a nómina (el mes en curso no entra hasta que termina), hasta un
// máximo de 12; cuando hay más, deja fuera el más antiguo. Así la media crece mes a mes y,
// a partir del año, es la de los últimos 12 meses como antes.
import { finMesFinanciero, inicioMesFinanciero, mesDe, type OpcionesMesFinanciero } from "@/lib/mesFinanciero";

export const MAXIMO_MESES_MEDIA = 12;

export type VentanaMedia = {
  desde: string; // primer día (inclusive) del mes más antiguo de la media
  hasta: string; // último día (inclusive) del último mes completo
  meses: number;
};

function siguiente(clave: string): string {
  const y = Number(clave.slice(0, 4));
  const m = Number(clave.slice(5, 7));
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

// null si no hay fecha de inicio (se usa la ventana de siempre) o si todavía no ha
// terminado ningún mes desde ella.
export function ventanaMedia(inicio: string | null, hoy: string, opciones: OpcionesMesFinanciero): VentanaMedia | null {
  if (!inicio) return null;
  const primero = mesDe(inicio, opciones);
  const enCurso = mesDe(hoy, opciones);
  const completos: string[] = [];
  for (let m = primero; m < enCurso; m = siguiente(m)) completos.push(m);
  if (completos.length === 0) return null;

  const usados = completos.slice(-MAXIMO_MESES_MEDIA);
  const ym = (clave: string) => [Number(clave.slice(0, 4)), Number(clave.slice(5, 7))] as const;
  const [y0, m0] = ym(usados[0]);
  const [y1, m1] = ym(usados[usados.length - 1]);
  const desde = inicioMesFinanciero(y0, m0, opciones);
  return {
    // Nada anterior a la fecha de inicio, aunque el mes financiero empiece antes.
    desde: desde < inicio ? inicio : desde,
    hasta: finMesFinanciero(y1, m1, opciones),
    meses: usados.length,
  };
}
