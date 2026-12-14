import Link from "next/link";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import {
  actualizarCategoriaMovimiento,
  crearMovimiento,
  crearTraspaso,
  eliminarMovimiento,
  eliminarTraspaso,
  vincularComoTraspaso,
  marcarComoTraspasoConCuenta,
  aceptarTraspasoSugerido,
  descartarTraspasoSugerido,
  actualizarProrrateo,
  actualizarRepeticionMovimiento,
  actualizarInmuebleMovimiento,
} from "./actions";
import { asignarMovimientoAInversion } from "../inversiones/actions";
import { formatMoneda } from "@/lib/formato";
import { VistaCalendario } from "./VistaCalendario";

// Lista o calendario. Enlaces y no un estado de cliente: así la vista elegida se puede
// guardar, compartir y volver con el botón Atrás.
function SelectorVista({ vista }: { vista: "lista" | "calendario" }) {
  const clase = (activa: boolean) =>
    `rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
      activa ? "bg-ink text-on-ink" : "text-ink-secondary hover:text-ink"
    }`;
  return (
    <div className="flex w-fit rounded-full bg-chip p-1" role="group" aria-label="Vista de movimientos">
      <Link href="/movimientos" className={clase(vista === "lista")} aria-current={vista === "lista" ? "page" : undefined}>
        Lista
      </Link>
      <Link
        href="/movimientos?vista=calendario"
        className={clase(vista === "calendario")}
        aria-current={vista === "calendario" ? "page" : undefined}
      >
        Calendario
      </Link>
    </div>
  );
}
import { NuevoMovimiento } from "./NuevoMovimiento";
import { NuevoTraspaso } from "./NuevoTraspaso";
import { MovimientosTabla, type MovimientoFila } from "./MovimientosTabla";
import { FiltrosMovimientos } from "./FiltrosMovimientos";
import { aplicarFiltrosMovimientos, leerFiltrosMovimientos } from "@/lib/filtrosMovimientos";
import { ordenarCategoriasJerarquia } from "@/lib/categorias";
import { sugerirCategoria, type ReglaCategorizacion } from "@/lib/categorizacion";
import { obtenerConfiguracion } from "@/lib/configuracion";
import { obtenerOrdenTabla } from "@/lib/ordenTabla";
import { encontrarCandidatosTraspaso, type CandidatoTraspaso } from "@/lib/traspasos";
import { conFechaCierre } from "@/lib/cuentasCerradasServidor";

type Movimiento = {
  id: string;
  cuenta_id: string | null;
  fecha: string;
  descripcion: string;
  importe: number;
  tipo: string;
  categoria_id: string | null;
  traspaso_grupo_id: string | null;
  tipo_original: string | null;
  cuentas: { nombre: string; banco_nombre: string } | null;
  categorias: { nombre: string } | null;
  inmueble_id: string | null;
  traspaso_sugerido_cuenta_id?: string | null;
};

const SELECT_MOVIMIENTO = "*, cuentas!cuenta_id(nombre, banco_nombre), categorias!categoria_id(nombre)";

export default async function MovimientosPage({
  searchParams,
}: {
  searchParams: Promise<{
    vista?: string;
    mes?: string;
    limite?: string;
    cuenta?: string;
    categoria?: string;
    desde?: string;
    hasta?: string;
    tipo?: string;
  }>;
}) {
  const parametros = await searchParams;
  const { vista: vistaParam, mes: mesParam, limite: limiteParam } = parametros;
  // "Ver más": la lista carga los 200 más recientes y cada pulsación añade otros 200.
  const PASO = 200;
  const limiteNum = Number(limiteParam);
  const limite = Number.isFinite(limiteNum) && limiteNum > PASO ? Math.min(Math.floor(limiteNum), 20000) : PASO;
  const supabase = await createClient();

  if (vistaParam === "calendario") {
    const {
      data: { user: usuario },
    } = await supabase.auth.getUser();
    const configuracion = usuario ? await obtenerConfiguracion(supabase, usuario.id) : null;
    const mes = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam) ? mesParam : new Date().toISOString().slice(0, 7);
    return (
      <>
        <Nav />
        <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-sora text-[26px] font-bold text-ink">Movimientos</h1>
            <SelectorVista vista="calendario" />
          </div>
          <VistaCalendario mes={mes} moneda={configuracion?.moneda_base ?? "EUR"} />
        </main>
      </>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ---- Filtros (glosario v2, mejora 6): cuenta, categoría (con sus subcategorías), fechas
  // y tipo. Se aplican en la base de datos, así que "Ver más" y los totales van sobre lo
  // filtrado.
  const filtros = leerFiltrosMovimientos(parametros);
  let idsCategoriaFiltro: string[] | null = null;
  if (filtros.categoria) {
    const { data: cats } = await supabase.from("categorias").select("id, categoria_padre_id");
    idsCategoriaFiltro = [
      filtros.categoria,
      ...(cats ?? []).filter((c) => c.categoria_padre_id === filtros.categoria).map((c) => c.id as string),
    ];
  }
  const filtrar = <T,>(consulta: T): T => aplicarFiltrosMovimientos(consulta, filtros, idsCategoriaFiltro);
  const hayFiltros = Object.values(filtros).some(Boolean);
  const consultaFiltros = new URLSearchParams(
    Object.entries(filtros).filter((e): e is [string, string] => Boolean(e[1]))
  ).toString();

  const [
    { data: movimientos, count: totalMovimientos },
    { data: pendientes },
    { data: cuentasTodas },
    { data: categorias },
    { data: reglas },
    { data: inversiones },
    { data: operacionesInversion },
    config,
    ordenSinCategorizar,
    ordenCategorizados,
    { data: inmuebles },
  ] = await Promise.all([
    filtrar(supabase.from("movimientos").select(SELECT_MOVIMIENTO, { count: "exact" }))
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(0, Math.min(limite, 1000) - 1),
    // Los pendientes de categorizar se piden aparte y sin el recorte de 200: son la lista
    // de trabajo de esta pantalla, y con el límite quedaban escondidos justo los que más
    // falta hacía repasar. El 2026-09-21 había 110 sin categorizar y la pantalla mostraba
    // CERO, porque todos eran anteriores al movimiento nº 200 (25/08).
    filtrar(supabase.from("movimientos").select(SELECT_MOVIMIENTO))
      .is("categoria_id", null)
      // Glosario: solo los gastos e ingresos se categorizan. Los traspasos y los movimientos
      // de inversión no aparecen nunca como pendientes.
      .in("tipo", ["gasto", "ingreso"])
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("cuentas").select("id, nombre, banco_nombre, ambito, activa").order("nombre"),
    supabase
      .from("categorias")
      .select("id, nombre, categoria_padre_id, es_categoria_inversion")
      .order("nombre"),
    supabase.from("reglas_categorizacion").select("patron_descripcion, categoria_id, veces_usada"),
    supabase.from("inversiones").select("id, nombre").order("nombre"),
    supabase.from("inversion_operaciones").select("movimiento_id, inversion_id").not("movimiento_id", "is", null),
    user ? obtenerConfiguracion(supabase, user.id) : null,
    user ? obtenerOrdenTabla(supabase, user.id, "movimientos_sin_categorizar") : null,
    user ? obtenerOrdenTabla(supabase, user.id, "movimientos") : null,
    supabase.from("inmuebles").select("id, nombre").order("nombre"),
  ]);

  const categoriasOrdenadas = ordenarCategoriasJerarquia(categorias ?? []);
  // Glosario v2, mejora 2: las cuentas cerradas llevan su fecha de cierre. En el alta de un
  // movimiento o de un traspaso solo se ofrecen si la fecha es igual o anterior al cierre (lo
  // decide el formulario al cambiar la fecha). Las abiertas primero.
  const cuentas = (await conFechaCierre(supabase, [...(cuentasTodas ?? [])])).sort(
    (a, b) => Number(b.activa) - Number(a.activa)
  );
  const cuentaAbierta = new Map(cuentas.map((c) => [c.id, Boolean(c.activa)]));
  const hayCuentas = cuentas.length > 0;
  const hoy = new Date().toISOString().slice(0, 10);
  const moneda = config?.moneda_base ?? "EUR";
  const reglasCategorizacion = (reglas ?? []) as ReglaCategorizacion[];

  // Supabase devuelve como mucho 1.000 filas por consulta: más allá se pide por tandas.
  const masAntiguos: unknown[] = [];
  for (let desde = 1000; desde < limite && desde < (totalMovimientos ?? 0); desde += 1000) {
    const { data: tanda } = await filtrar(supabase.from("movimientos").select(SELECT_MOVIMIENTO))
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(desde, Math.min(desde + 1000, limite) - 1);
    masAntiguos.push(...(tanda ?? []));
  }
  const recientes = [...(movimientos ?? []), ...masAntiguos] as unknown as Movimiento[];
  const pendientesCrudos = (pendientes ?? []) as unknown as Movimiento[];
  const categorizados = recientes.filter((m) => m.tipo === "traspaso" || m.tipo === "inversion" || m.categoria_id);

  const ambitoPorCuenta = new Map(
    (cuentas ?? []).map((c) => [c.id, ((c as { ambito?: string }).ambito ?? "personal") as string])
  );
  const nombreCuenta = new Map(
    (cuentas ?? []).map((c) => [c.id, c.banco_nombre ? `${c.banco_nombre} — ${c.nombre}` : c.nombre])
  );
  const sinCategorizar = pendientesCrudos;

  // Cuentas con las que un movimiento puede formar traspaso: las demás de su misma propiedad.
  const cuentasTraspasoPara = (m: Movimiento) =>
    (cuentas ?? [])
      .filter(
        (c) =>
          c.id !== m.cuenta_id &&
          // Glosario v2: las cuentas cerradas nunca entran en el emparejamiento automático
          // (ni como la otra cuenta ni como la del propio movimiento).
          cuentaAbierta.get(c.id) &&
          cuentaAbierta.get(m.cuenta_id ?? "") &&
          ambitoPorCuenta.get(c.id) === ambitoPorCuenta.get(m.cuenta_id ?? "")
      )
      .map((c) => ({ id: c.id, label: nombreCuenta.get(c.id) ?? c.nombre }));
  const datosTraspaso = (m: Movimiento) => ({
    cuentasTraspaso: cuentasTraspasoPara(m),
    traspasoSugeridoCuenta: m.traspaso_sugerido_cuenta_id ? nombreCuenta.get(m.traspaso_sugerido_cuenta_id) ?? null : null,
  });

  // Para buscar la pareja de un traspaso hacen falta las dos listas juntas, sin repetir
  // los movimientos que aparecen en ambas.
  const idsRecientes = new Set(recientes.map((m) => m.id));
  const todos = [...recientes, ...sinCategorizar.filter((m) => !idsRecientes.has(m.id))];

  // Vínculo movimiento -> inversión, para ofrecer "¿es una aportación?" solo donde tiene
  // sentido: movimientos de una categoría marcada como inversión que todavía no tienen
  // operación. La categoría efectiva es la del padre cuando es una subcategoría.
  const nombreInversion = new Map((inversiones ?? []).map((i) => [i.id, i.nombre]));
  const inversionPorMovimiento = new Map(
    (operacionesInversion ?? []).map((o) => [o.movimiento_id as string, nombreInversion.get(o.inversion_id) ?? null])
  );
  const categoriaPadreId = new Map((categorias ?? []).map((c) => [c.id, c.categoria_padre_id as string | null]));
  const categoriaEsInversion = new Map(
    (categorias ?? []).map((c) => [c.id, (c as { es_categoria_inversion?: boolean }).es_categoria_inversion === true])
  );
  const esCategoriaInversion = (categoriaId: string | null) => {
    if (!categoriaId) return false;
    const efectiva = categoriaPadreId.get(categoriaId) ?? categoriaId;
    return categoriaEsInversion.get(efectiva) === true || categoriaEsInversion.get(categoriaId) === true;
  };

  const datosInversion = (m: Movimiento) => ({
    esAporteInversion: m.tipo !== "traspaso" && m.tipo !== "inversion" && esCategoriaInversion(m.categoria_id),
    inversionAsignada: inversionPorMovimiento.get(m.id) ?? null,
  });

  const candidatosPorMovimiento = new Map<string, CandidatoTraspaso[]>(
    todos
      .filter((m) => m.tipo === "gasto" || m.tipo === "ingreso")
      .map((m) => [
        m.id,
        // Glosario v2: las cuentas cerradas quedan fuera de las parejas sugeridas, aunque el
        // movimiento sea anterior al cierre. Con ellas el traspaso solo se crea a mano.
        !cuentaAbierta.get(m.cuenta_id ?? "")
          ? []
          : encontrarCandidatosTraspaso(
          m,
          todos.filter(
            (o) =>
              o.tipo !== "inversion" &&
              cuentaAbierta.get(o.cuenta_id ?? "") === true &&
              ambitoPorCuenta.get(o.cuenta_id ?? "") === ambitoPorCuenta.get(m.cuenta_id ?? "")
          )
        ),
      ])
  );

  const filasSinCategorizar: MovimientoFila[] = sinCategorizar.map((m) => ({
    ...m,
    sugeridaId: sugerirCategoria(m.descripcion, reglasCategorizacion),
    candidatosTraspaso: candidatosPorMovimiento.get(m.id) ?? [],
    ...datosInversion(m),
    ...datosTraspaso(m),
  }));

  const filasCategorizados: MovimientoFila[] = categorizados.map((m) => ({
    ...m,
    candidatosTraspaso: candidatosPorMovimiento.get(m.id) ?? [],
    ...datosInversion(m),
    ...datosTraspaso(m),
  }));

  const propsTabla = {
    categoriasOrdenadas,
    moneda,
    inversiones: inversiones ?? [],
    inmuebles: inmuebles ?? [],
    actualizarInmueble: actualizarInmuebleMovimiento,
    actualizarProrrateo,
    actualizarRepeticion: actualizarRepeticionMovimiento,
    actualizarCategoriaMovimiento,
    vincularComoTraspaso,
    marcarComoTraspasoConCuenta,
    aceptarTraspasoSugerido,
    descartarTraspasoSugerido,
    eliminarTraspaso,
    eliminarMovimiento,
    asignarMovimientoAInversion,
  };
  const formatEUR = (v: number) => formatMoneda(v, moneda);

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="font-sora text-[26px] font-bold text-ink">Movimientos</h1>
            <SelectorVista vista="lista" />
          </div>
          {/* Las tres acciones juntas y en una sola línea: antes "Nuevo traspaso" e
              "Importar CSV" iban arriba a la derecha y "+ Nuevo movimiento" debajo a la
              izquierda en negro, así que no se leía cuál era la principal. */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/movimientos/importar"
              className="rounded-btn border border-border-strong bg-surface px-[18px] py-2.5 text-sm font-semibold text-ink-secondary hover:bg-chip"
            >
              Importar CSV
            </Link>
            <Link
              href="/movimientos/excel"
              className="rounded-btn border border-border-strong bg-surface px-[18px] py-2.5 text-sm font-semibold text-ink-secondary hover:bg-chip"
            >
              Revisar en Excel
            </Link>
            <NuevoTraspaso cuentas={cuentas ?? []} categorias={categoriasOrdenadas} action={crearTraspaso} hoy={hoy} />
            {hayCuentas && (
              <NuevoMovimiento
                action={crearMovimiento}
                cuentas={cuentas ?? []}
                categorias={categoriasOrdenadas}
                reglas={reglasCategorizacion}
                hoy={hoy}
                inmuebles={inmuebles ?? []}
              />
            )}
          </div>
        </div>

        {!hayCuentas && (
          <p className="text-sm text-ink-tertiary">
            Antes de añadir movimientos, da de alta una cuenta en la sección Cuentas.
          </p>
        )}

        <FiltrosMovimientos
          filtros={filtros}
          hayFiltros={hayFiltros}
          cuentas={cuentas.map((c) => ({ id: c.id, label: `${c.banco_nombre ? `${c.banco_nombre} — ` : ""}${c.nombre}${c.activa ? "" : " (cerrada)"}` }))}
          categorias={(categorias ?? []).filter((c) => !c.categoria_padre_id).map((c) => ({ id: c.id, label: c.nombre }))}
        />

        <>
            {filasSinCategorizar.length > 0 && (
              <div className="overflow-hidden rounded-card border border-forecast/30 bg-surface shadow-card">
                <div className="border-b border-forecast/20 bg-forecast/10 px-4 py-3">
                  <h2 className="text-[13px] font-semibold text-forecast">
                    Sin categorizar ({filasSinCategorizar.length})
                  </h2>
                </div>
                <MovimientosTabla
                  tablaKey="movimientos_sin_categorizar"
                  movimientos={filasSinCategorizar}
                  ordenInicial={ordenSinCategorizar}
                  {...propsTabla}
                />
              </div>
            )}

            <div className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
              <div className="border-b border-border px-4 py-3">
                <h2 className="text-[13px] font-semibold text-ink-secondary">
                  Categorizados ({filasCategorizados.length})
                </h2>
              </div>
              <MovimientosTabla
                tablaKey="movimientos"
                movimientos={filasCategorizados}
                ordenInicial={ordenCategorizados}
                mensajeVacio="Todavía no hay movimientos categorizados."
                {...propsTabla}
              />
              {(totalMovimientos ?? 0) > recientes.length && (
                <div className="flex flex-wrap items-center justify-center gap-3 border-t border-border px-4 py-4 text-[13px]">
                  <span className="text-ink-tertiary">
                    Viendo los {recientes.length} más recientes de {totalMovimientos}
                    {recientes.length > 0 && ` (desde el ${recientes[recientes.length - 1].fecha.split("-").reverse().join("/")})`}
                  </span>
                  <Link
                    href={`/movimientos?limite=${limite + PASO}${consultaFiltros ? `&${consultaFiltros}` : ""}`}
                    scroll={false}
                    className="rounded-btn border border-border-strong bg-surface px-4 py-2 font-semibold text-ink-secondary hover:bg-chip"
                  >
                    Ver más
                  </Link>
                </div>
              )}
            </div>
        </>
      </main>
    </>
  );
}
