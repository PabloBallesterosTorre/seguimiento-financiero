"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { aplicarTema, guardarMenuPlegado, leerTema, menuPlegado, type Tema } from "@/lib/tema";

// Cinco secciones en vez de diez pestañas (auditoría de diseño, tanda 11). Se agrupan por
// la pregunta que responden, no por la tabla que enseñan:
//
//   Home        ¿voy bien?          Movimientos  ¿qué ha pasado?
//   Patrimonio  ¿cuánto tengo?      Futuro       ¿qué va a pasar?
//   Informes    ¿en qué se me va?
//
// Previsión, Planificador e Informes competían entre sí —las tres enseñan dinero a lo
// largo del tiempo— y desde ninguna se entendía en qué se diferenciaban. Agrupadas, la
// diferencia la da la sección: Futuro proyecta, Informes mira atrás.
//
// M-06: el agrupado se mantiene, pero pasa de una barra superior con segunda fila a un menú
// lateral izquierdo con las subpantallas anidadas bajo su sección. La barra obligaba a
// mirar dos filas para saber dónde estabas y escondía las subpantallas de las demás
// secciones; en vertical caben todas a la vista y el ancho deja de ser un problema (la
// barra horizontal ya rozó el scroll lateral con diez enlaces, ver tanda 11).
//
// Las rutas NO cambian: `/cuentas` sigue siendo `/cuentas`. Solo cambia cómo se agrupan en
// el menú, así que ningún enlace guardado se rompe.

type Seccion = {
  href: string;
  label: string;
  // Rutas que encienden esta sección, además de la propia. Permite que /categorias marque
  // "Movimientos" aunque cuelgue de otra URL.
  rutas: string[];
  icono: ReactNode;
  hijos?: { href: string; label: string }[];
};

// Iconos en SVG en línea, trazo de 1,5 y `currentColor`: siguen el color del texto en los
// dos temas y no hace falta ninguna librería de iconos para cinco dibujos.
function Icono({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[18px] w-[18px] shrink-0"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ICONOS = {
  home: (
    <Icono>
      <path d="M3.5 9 10 3.5 16.5 9" />
      <path d="M5 7.8V16.5h3.5v-4h3v4H15V7.8" />
    </Icono>
  ),
  movimientos: (
    <Icono>
      <path d="M4 6.5h11M12 3.5l3 3-3 3" />
      <path d="M16 13.5H5M8 10.5l-3 3 3 3" />
    </Icono>
  ),
  patrimonio: (
    <Icono>
      <path d="M3 8 10 4l7 4" />
      <path d="M4.5 8.5v6M8.5 8.5v6M11.5 8.5v6M15.5 8.5v6" />
      <path d="M3 16.5h14" />
    </Icono>
  ),
  futuro: (
    <Icono>
      <path d="M3 15.5 7.5 11l3 3L17 7.5" />
      <path d="M12.5 7.5H17V12" />
    </Icono>
  ),
  informes: (
    <Icono>
      <path d="M3.5 16.5h13" />
      <path d="M6 13.5V10M10 13.5V5.5M14 13.5V8" />
    </Icono>
  ),
  configuracion: (
    <Icono>
      <circle cx="10" cy="10" r="2.5" />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
    </Icono>
  ),
  salir: (
    <Icono>
      <path d="M8 3.5H4.5v13H8" />
      <path d="M12.5 6.5 16 10l-3.5 3.5M16 10H8" />
    </Icono>
  ),
  claro: (
    <Icono>
      <circle cx="10" cy="10" r="3" />
      <path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1 1M14.3 14.3l1 1M4.7 15.3l1-1M14.3 5.7l1-1" />
    </Icono>
  ),
  oscuro: (
    <Icono>
      <path d="M15.5 12.2A6 6 0 0 1 7.8 4.5a6 6 0 1 0 7.7 7.7Z" />
    </Icono>
  ),
  sistema: (
    <Icono>
      <rect x="3" y="4" width="14" height="9.5" rx="1.5" />
      <path d="M7.5 16.5h5M10 13.5v3" />
    </Icono>
  ),
};

const secciones: Seccion[] = [
  { href: "/home", label: "Home", rutas: ["/home"], icono: ICONOS.home },
  {
    href: "/movimientos",
    label: "Movimientos",
    rutas: ["/movimientos", "/categorias"],
    icono: ICONOS.movimientos,
    hijos: [
      { href: "/movimientos", label: "Movimientos" },
      { href: "/categorias", label: "Categorías" },
      { href: "/movimientos/importar", label: "Importar" },
    ],
  },
  {
    href: "/cuentas",
    label: "Patrimonio",
    rutas: ["/cuentas", "/bancos", "/inversiones", "/inmuebles", "/deudas"],
    icono: ICONOS.patrimonio,
    hijos: [
      { href: "/cuentas", label: "Cuentas" },
      { href: "/bancos", label: "Bancos" },
      { href: "/inversiones", label: "Inversión" },
      { href: "/inmuebles", label: "Activos" },
      { href: "/deudas", label: "Deuda" },
    ],
  },
  {
    href: "/prevision",
    label: "Futuro",
    rutas: ["/prevision", "/planificador", "/metas"],
    icono: ICONOS.futuro,
    hijos: [
      { href: "/prevision", label: "Previsión" },
      { href: "/planificador", label: "Planificador" },
      { href: "/metas", label: "Metas de compra" },
    ],
  },
  { href: "/informes", label: "Informes", rutas: ["/informes"], icono: ICONOS.informes },
];

// Categorías y Configuración no son destinos, son ajustes: se tocan una vez y no se vuelve.
// Categorías se va con Movimientos, que es donde se usan; Configuración, abajo del todo
// junto al tema y Salir, lejos de lo que se abre a diario.
const ajustes = [{ href: "/configuracion", label: "Configuración", icono: ICONOS.configuracion }];

function coincide(pathname: string, ruta: string) {
  return pathname === ruta || pathname.startsWith(`${ruta}/`);
}

function enSeccion(pathname: string | null, seccion: Seccion): boolean {
  if (!pathname) return false;
  return seccion.rutas.some((r) => coincide(pathname, r));
}

// La subpantalla activa es la coincidencia MÁS LARGA: /movimientos/importar también empieza
// por /movimientos, y sin esto se encendían Movimientos e Importar a la vez.
function hijoActivo(pathname: string | null, hijos: { href: string }[]): string | null {
  if (!pathname) return null;
  return hijos
    .filter((h) => coincide(pathname, h.href))
    .reduce<string | null>((mejor, h) => (mejor === null || h.href.length > mejor.length ? h.href : mejor), null);
}

function Logo({ onNavegar }: { onNavegar?: () => void }) {
  return (
    <Link
      href="/home"
      onClick={onNavegar}
      className="flex min-w-0 items-center gap-2.5 hover:no-underline"
      aria-label="Inicio"
      title="Seguimiento Financiero"
    >
      <div className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] bg-accent-soft text-accent">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          <rect x="1" y="8" width="2.6" height="5" rx="1" />
          <rect x="5.7" y="4.5" width="2.6" height="8.5" rx="1" />
          <rect x="10.4" y="1" width="2.6" height="12" rx="1" />
        </svg>
      </div>
      <span className="truncate text-[13px] font-semibold text-ink-tertiary plegado:hidden">
        Seguimiento Financiero
      </span>
    </Link>
  );
}

const OPCIONES_TEMA: { valor: Tema; label: string }[] = [
  { valor: "claro", label: "Claro" },
  { valor: "oscuro", label: "Oscuro" },
  { valor: "sistema", label: "Sistema" },
];

function SelectorTema() {
  // Arranca en "sistema" y se corrige al montar: el valor real vive en localStorage, que el
  // servidor no ve. El tema ya está bien pintado desde antes (lo pone el script del
  // <head>); esto solo decide qué botón sale marcado.
  const [tema, setTema] = useState<Tema>("sistema");
  useEffect(() => setTema(leerTema()), []);

  function elegir(t: Tema) {
    aplicarTema(t);
    setTema(t);
  }

  const indice = OPCIONES_TEMA.findIndex((o) => o.valor === tema);
  const siguiente = OPCIONES_TEMA[(indice + 1) % OPCIONES_TEMA.length];
  const actual = OPCIONES_TEMA[indice];

  return (
    <>
      <div role="radiogroup" aria-label="Tema" className="flex rounded-full bg-chip p-1 plegado:hidden">
        {OPCIONES_TEMA.map((o) => {
          const activo = tema === o.valor;
          return (
            <button
              key={o.valor}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={() => elegir(o.valor)}
              title={o.valor === "sistema" ? "Seguir el tema del sistema" : `Tema ${o.label.toLowerCase()}`}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 py-1.5 text-[12px] font-semibold transition-colors ${
                activo ? "bg-surface text-ink shadow-card" : "text-ink-secondary hover:text-ink"
              }`}
            >
              <span className="[&>svg]:h-[14px] [&>svg]:w-[14px]">{ICONOS[o.valor]}</span>
              {o.label}
            </button>
          );
        })}
      </div>
      {/* Plegado no caben tres botones: uno solo que va rotando claro → oscuro → sistema. */}
      <button
        type="button"
        onClick={() => elegir(siguiente.valor)}
        title={`Tema: ${actual.label.toLowerCase()}. Pulsa para cambiar a ${siguiente.label.toLowerCase()}.`}
        aria-label={`Tema: ${actual.label.toLowerCase()}. Cambiar a ${siguiente.label.toLowerCase()}`}
        className="hidden h-9 w-full items-center justify-center rounded-btn text-ink-secondary hover:bg-chip hover:text-ink plegado:flex"
      >
        {ICONOS[tema]}
      </button>
    </>
  );
}

// Lo que va dentro del menú, igual en el lateral de escritorio y en el panel del móvil.
function ContenidoMenu({ onNavegar }: { onNavegar?: () => void }) {
  const pathname = usePathname();

  return (
    <>
      <nav aria-label="Secciones" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3 plegado:px-2">
        {secciones.map((seccion) => {
          const activo = enSeccion(pathname, seccion);
          const activoHijo = seccion.hijos ? hijoActivo(pathname, seccion.hijos) : null;
          return (
            <div key={seccion.href}>
              <Link
                href={seccion.href}
                onClick={onNavegar}
                title={seccion.label}
                aria-label={seccion.label}
                aria-current={activo && !seccion.hijos ? "page" : undefined}
                className={`flex items-center gap-3 rounded-btn px-3 py-2 text-sm hover:no-underline plegado:justify-center plegado:px-0 ${
                  activo
                    ? // Con subpantallas, el fondo lo lleva la subpantalla activa; la sección
                      // solo se marca en negrita. Plegado no hay subpantallas a la vista, así
                      // que entonces sí lleva el fondo la sección.
                      `font-semibold text-ink ${seccion.hijos ? "plegado:bg-chip" : "bg-chip"}`
                    : "font-medium text-ink-secondary hover:bg-chip hover:text-ink"
                }`}
              >
                {seccion.icono}
                <span className="truncate plegado:hidden">{seccion.label}</span>
              </Link>
              {seccion.hijos && (
                <div className="mb-1.5 ml-[21px] mt-0.5 flex flex-col gap-0.5 border-l border-border pl-3 plegado:hidden">
                  {seccion.hijos.map((hijo) => {
                    const esActivo = activoHijo === hijo.href;
                    return (
                      <Link
                        key={hijo.href}
                        href={hijo.href}
                        onClick={onNavegar}
                        aria-current={esActivo ? "page" : undefined}
                        className={`truncate rounded-btn px-2.5 py-1.5 text-[13px] hover:no-underline ${
                          esActivo
                            ? "bg-chip font-semibold text-ink"
                            : "font-medium text-ink-tertiary hover:bg-chip hover:text-ink"
                        }`}
                      >
                        {hijo.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-border px-3 py-3 plegado:px-2">
        {ajustes.map((a) => {
          const activo = pathname ? coincide(pathname, a.href) : false;
          return (
            <Link
              key={a.href}
              href={a.href}
              onClick={onNavegar}
              title={a.label}
              aria-label={a.label}
              aria-current={activo ? "page" : undefined}
              className={`flex items-center gap-3 rounded-btn px-3 py-2 text-sm hover:no-underline plegado:justify-center plegado:px-0 ${
                activo ? "bg-chip font-semibold text-ink" : "font-medium text-ink-secondary hover:bg-chip hover:text-ink"
              }`}
            >
              {a.icono}
              <span className="truncate plegado:hidden">{a.label}</span>
            </Link>
          );
        })}
        <div className="py-1">
          <SelectorTema />
        </div>
        <form action="/logout" method="post">
          <button
            type="submit"
            title="Salir"
            aria-label="Salir"
            className="flex w-full items-center gap-3 rounded-btn px-3 py-2 text-left text-sm font-medium text-ink-secondary hover:bg-chip hover:text-ink plegado:justify-center plegado:px-0"
          >
            {ICONOS.salir}
            <span className="plegado:hidden">Salir</span>
          </button>
        </form>
      </div>
    </>
  );
}

function BotonPlegar() {
  // El estado real es la clase `menu-plegado` de <html> (la pone el script del <head> antes
  // de pintar); aquí solo se refleja para el `aria-expanded` y la etiqueta del botón.
  const [plegado, setPlegado] = useState(false);
  useEffect(() => setPlegado(menuPlegado()), []);

  function alternar() {
    const nuevo = !menuPlegado();
    guardarMenuPlegado(nuevo);
    setPlegado(nuevo);
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-controls="menu-lateral"
      aria-expanded={!plegado}
      aria-label={plegado ? "Desplegar menú" : "Plegar menú"}
      title={plegado ? "Desplegar menú" : "Plegar menú"}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-btn text-ink-tertiary hover:bg-chip hover:text-ink"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-[18px] w-[18px]" aria-hidden="true">
        <rect x="3" y="3.5" width="14" height="13" rx="2" />
        <path d="M8 3.5v13" />
        <path
          d={plegado ? "M11 8.5 12.8 10 11 11.5" : "M13 8.5 11.2 10 13 11.5"}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export function Nav() {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const botonCerrar = useRef<HTMLButtonElement>(null);

  // Al navegar se cierra el panel del móvil: si no, la página nueva carga debajo de él.
  useEffect(() => setAbierto(false), [pathname]);

  // Escape cierra, el foco va al botón de cerrar al abrir y el fondo deja de hacer scroll
  // mientras el panel está encima.
  useEffect(() => {
    if (!abierto) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setAbierto(false);
    }
    document.addEventListener("keydown", escape);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    botonCerrar.current?.focus();
    return () => {
      document.removeEventListener("keydown", escape);
      document.body.style.overflow = overflowAnterior;
    };
  }, [abierto]);

  const cerrar = () => setAbierto(false);

  return (
    <>
      {/* Escritorio: menú fijo a la izquierda. El hueco para el contenido lo abre
          globals.css (`body:has(#menu-lateral)`), así que las páginas no tienen que saber
          si el menú está abierto o plegado. */}
      <aside
        id="menu-lateral"
        data-plegable
        aria-label="Menú principal"
        className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-sidebar transition-[width] duration-200 md:flex plegado:w-16"
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4 plegado:flex-col plegado:justify-center plegado:gap-1 plegado:px-0 plegado:pt-2 plegado:h-auto plegado:pb-1">
          <Logo />
          <BotonPlegar />
        </div>
        <ContenidoMenu />
      </aside>

      {/* Móvil: barra con hamburguesa y el menú como panel deslizante. */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-page px-4 md:hidden">
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Abrir menú"
          aria-expanded={abierto}
          aria-controls="menu-movil"
          className="flex h-9 w-9 items-center justify-center rounded-btn text-ink hover:bg-chip"
        >
          <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
            <path d="M3 5.5H17M3 10H17M3 14.5H17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        <Logo />
      </header>

      <div className={`fixed inset-0 z-40 md:hidden ${abierto ? "" : "pointer-events-none"}`}>
        <div
          className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${abierto ? "opacity-100" : "opacity-0"}`}
          onClick={cerrar}
          aria-hidden="true"
        />
        {/* `invisible` al cerrar: fuera de pantalla no basta, el tabulador seguiría
            entrando en los enlaces escondidos. */}
        <div
          id="menu-movil"
          role="dialog"
          aria-modal="true"
          aria-label="Menú principal"
          className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-sidebar shadow-xl transition-[transform,visibility] duration-200 ${
            abierto ? "visible translate-x-0" : "invisible -translate-x-full"
          }`}
        >
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
            <Logo onNavegar={cerrar} />
            <button
              ref={botonCerrar}
              type="button"
              onClick={cerrar}
              aria-label="Cerrar menú"
              className="flex h-9 w-9 items-center justify-center rounded-btn text-ink hover:bg-chip"
            >
              <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5" aria-hidden="true">
                <path d="M4.5 4.5l11 11M15.5 4.5l-11 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <ContenidoMenu onNavegar={cerrar} />
        </div>
      </div>
    </>
  );
}
