// Tema claro/oscuro y estado del menú lateral (M-01 y M-06).
//
// Se guardan en localStorage y los aplica un script en línea del <head> (ver
// `SCRIPT_PREFERENCIAS`) ANTES de que se pinte nada: así no hay parpadeo de tema claro al
// cargar en oscuro, ni un salto del contenido cuando el menú estaba plegado. Se descartó la
// cookie porque obligaría a leerla en el layout raíz y volvería dinámicas también las
// páginas públicas (login, registro).

export type Tema = "claro" | "oscuro" | "sistema";

export const CLAVE_TEMA = "tema";
export const CLAVE_MENU_PLEGADO = "menu-plegado";

// Se ejecuta tal cual en el navegador, antes de hidratar. Todo en try/catch: con el
// almacenamiento bloqueado (modo privado estricto, cookies de terceros…) la app tiene que
// seguir cargando, aunque sea en el tema por defecto.
export const SCRIPT_PREFERENCIAS = `(function(){
  var d = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function leer(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function aplicar(){
    var t = leer('${CLAVE_TEMA}');
    var oscuro = t === 'oscuro' || ((t !== 'claro') && !!(mq && mq.matches));
    d.classList.toggle('dark', oscuro);
  }
  aplicar();
  if (leer('${CLAVE_MENU_PLEGADO}') === '1') d.classList.add('menu-plegado');
  if (mq) {
    var cb = function(){ var t = leer('${CLAVE_TEMA}'); if (t !== 'claro' && t !== 'oscuro') aplicar(); };
    if (mq.addEventListener) mq.addEventListener('change', cb); else if (mq.addListener) mq.addListener(cb);
  }
})();`;

export function leerTema(): Tema {
  try {
    const t = localStorage.getItem(CLAVE_TEMA);
    return t === "claro" || t === "oscuro" ? t : "sistema";
  } catch {
    return "sistema";
  }
}

export function aplicarTema(tema: Tema) {
  try {
    if (tema === "sistema") localStorage.removeItem(CLAVE_TEMA);
    else localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Sin almacenamiento el cambio vale para esta pestaña y ya.
  }
  const oscuro =
    tema === "oscuro" || (tema === "sistema" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", Boolean(oscuro));
}

export function menuPlegado(): boolean {
  return document.documentElement.classList.contains("menu-plegado");
}

export function guardarMenuPlegado(plegado: boolean) {
  document.documentElement.classList.toggle("menu-plegado", plegado);
  try {
    if (plegado) localStorage.setItem(CLAVE_MENU_PLEGADO, "1");
    else localStorage.removeItem(CLAVE_MENU_PLEGADO);
  } catch {
    // Igual que con el tema: si no se puede guardar, se pliega solo hasta recargar.
  }
}
