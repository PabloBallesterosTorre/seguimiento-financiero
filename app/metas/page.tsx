import Link from "next/link";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import { obtenerConfiguracion } from "@/lib/configuracion";
import { proyectar } from "@/lib/proyeccion";
import { leerDatosProyeccion } from "@/lib/proyeccionDatos";
import { fondoDeVista, leerReparto } from "@/lib/repartoServidor";
import {
  ingresosMediosEsperados,
  mesEstimadoMeta,
  metaAprobada,
  objetivoMensual,
  type Meta,
} from "@/lib/reparto";
import { MetasClient, type FilaMeta, type GastoCandidato, type ResumenVista } from "./MetasClient";
import { actualizarMeta, cancelarMeta, comprarMeta, crearMeta } from "./actions";

type Ambito = "personal" | "conjunto";

function etiquetaMes(hoy: string, indice: number): string {
  const [y, m] = hoy.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + indice, 1));
  const t = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Glosario v2, mejora 5: Metas de compra. Lo que se quiere comprar, con su precio, y el
// fondo con que se compara: la suma de las cuentas de caprichos de su misma propiedad. Una
// meta se aprueba cuando el fondo cubre su precio; se marca como comprada con el gasto real.
// Aquí NO se enseña si el objetivo del mes está cumplido (se decide con los informes): solo
// cuánto toca traspasar.
export default async function MetasPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const hoy = new Date().toISOString().slice(0, 10);

  const [config, reparto, { data: metasRaw }, datosProyeccion] = await Promise.all([
    user ? obtenerConfiguracion(supabase, user.id) : null,
    leerReparto(supabase),
    supabase
      .from("metas_compra")
      .select("id, nombre, precio, ambito, estado, importe_compra, comprada_en, movimiento_id, created_at")
      .neq("estado", "cancelada")
      .order("created_at"),
    leerDatosProyeccion(supabase, hoy),
  ]);
  const moneda = config?.moneda_base ?? "EUR";
  const proyeccion = proyectar(datosProyeccion);

  const apartadoMetas = reparto.apartados.find((a) => a.tipo === "metas") ?? null;
  const cuentasAbiertas = reparto.cuentasCaprichos.filter((c) => c.activa);

  const resumen = (ambito: Ambito): ResumenVista => {
    const cuentas = cuentasAbiertas.filter((c) => c.ambito === ambito);
    const fondo = fondoDeVista(reparto, ambito);
    const ingresosMedios = ingresosMediosEsperados(proyeccion.meses.map((m) => m.vistas[ambito].ingresos));
    const objetivo = apartadoMetas ? objetivoMensual(apartadoMetas.porcentaje, ingresosMedios) : null;
    // Lo que la previsión espera en las cuentas de caprichos mes a mes (sus propios
    // ingresos y gastos previstos). Los traspasos no se prevén: los cubre el objetivo.
    const base = datosProyeccion.cuentas.filter((c) => cuentas.some((k) => k.id === c.id)).reduce((s, c) => s + c.saldo, 0);
    const flujo: number[] = [];
    let anterior = base;
    for (let i = 0; i < proyeccion.meses.length; i++) {
      const total = cuentas.reduce((s, c) => s + (proyeccion.saldosPorCuenta[c.id]?.[i] ?? 0), 0);
      flujo.push(total - anterior);
      anterior = total;
    }
    return {
      ambito,
      fondo,
      cuentas: cuentas.map((c) => ({ id: c.id, nombre: `${c.banco_nombre ? `${c.banco_nombre} — ` : ""}${c.nombre}`, saldo: c.saldo })),
      ingresosMedios,
      objetivo,
      flujo,
    };
  };
  const vistas = { personal: resumen("personal"), conjunto: resumen("conjunto") };

  const metas = (metasRaw ?? []).map((m) => ({
    id: m.id as string,
    nombre: m.nombre as string,
    precio: Number(m.precio),
    ambito: (m.ambito === "conjunto" ? "conjunto" : "personal") as Ambito,
    estado: m.estado as Meta["estado"],
    importe_compra: m.importe_compra === null ? null : Number(m.importe_compra),
    comprada_en: (m.comprada_en as string | null) ?? null,
  }));

  const filas: FilaMeta[] = metas.map((m) => {
    const v = vistas[m.ambito];
    const aprobada = metaAprobada(m, v.fondo);
    const indice =
      m.estado === "activa" && !aprobada && v.cuentas.length > 0
        ? mesEstimadoMeta(m.precio, v.fondo, v.objetivo ?? 0, v.flujo)
        : null;
    return {
      ...m,
      aprobada,
      falta: Math.max(0, Math.round((m.precio - v.fondo) * 100) / 100),
      sinCuentas: v.cuentas.length === 0,
      estimacion: indice === null ? null : etiquetaMes(hoy, indice),
    };
  });

  // Gastos con los que se puede marcar una compra: los de las cuentas de caprichos de los
  // últimos 6 meses que no son ya la compra de otra meta.
  const idsCaprichos = reparto.cuentasCaprichos.map((c) => c.id);
  const usados = new Set((metasRaw ?? []).map((r) => r.movimiento_id as string | null).filter(Boolean));
  const desde = new Date(Date.now() - 183 * 86400000).toISOString().slice(0, 10);
  const { data: gastosRaw } = idsCaprichos.length
    ? await supabase
        .from("movimientos")
        .select("id, fecha, descripcion, importe, cuenta_id")
        .in("cuenta_id", idsCaprichos)
        .eq("tipo", "gasto")
        .lt("importe", 0)
        .gte("fecha", desde)
        .order("fecha", { ascending: false })
    : { data: [] };
  const nombreCuenta = new Map(reparto.cuentasCaprichos.map((c) => [c.id, c.nombre]));
  const ambitoCuenta = new Map(reparto.cuentasCaprichos.map((c) => [c.id, c.ambito]));
  const gastos: GastoCandidato[] = (gastosRaw ?? [])
    .filter((g) => !usados.has(g.id))
    .map((g) => ({
      id: g.id as string,
      fecha: g.fecha as string,
      descripcion: g.descripcion as string,
      importe: -Number(g.importe),
      cuenta: nombreCuenta.get(g.cuenta_id as string) ?? "",
      ambito: ambitoCuenta.get(g.cuenta_id as string) ?? "personal",
    }));

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-10">
        <div>
          <h1 className="font-sora text-[26px] font-bold text-ink">Metas de compra</h1>
          <p className="mt-1.5 max-w-3xl text-[13px] text-ink-secondary">
            Lo que quieres comprar, para comprarlo cuando se debe y no cuando se quiere. Cada meta se compara con el
            fondo de su propiedad: la suma de tus cuentas de caprichos personales o conjuntas. Cuando el fondo cubre el
            precio, la meta queda aprobada; al comprarla, la marcas con el gasto real.
          </p>
        </div>
        {!apartadoMetas && (
          <p className="max-w-3xl rounded-btn border border-forecast/40 bg-forecast/10 px-3 py-2.5 text-[13px] text-ink">
            Todavía no tienes un apartado de metas de compra en el reparto, así que no hay objetivo mensual ni fecha
            estimada. Añádelo en{" "}
            <Link href="/configuracion" className="font-semibold text-accent">
              Configuración → Reparto
            </Link>
            .
          </p>
        )}
        <MetasClient
          moneda={moneda}
          vistas={[vistas.personal, vistas.conjunto]}
          porcentajeMetas={apartadoMetas?.porcentaje ?? null}
          metas={filas}
          gastos={gastos}
          crearMeta={crearMeta}
          actualizarMeta={actualizarMeta}
          cancelarMeta={cancelarMeta}
          comprarMeta={comprarMeta}
        />
      </main>
    </>
  );
}
