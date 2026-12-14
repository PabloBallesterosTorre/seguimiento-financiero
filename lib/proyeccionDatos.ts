// Lee de la base de datos todo lo que necesita el cálculo de la previsión (lib/proyeccion)
// y lo convierte a su formato. Separado del cálculo para que este siga siendo una función
// pura y probada.

import type { createClient } from "@/lib/supabase/server";
import { leerTodas } from "@/lib/supabase/leerTodas";
import { valorActivo } from "@/lib/patrimonio";
import type { Ambito, DatosProyeccion, ImporteFijo, Repeticion } from "@/lib/proyeccion";
import { obtenerConfiguracion, obtenerOpcionesMesFinanciero } from "@/lib/configuracion";
import { ventanaMedia } from "@/lib/ventanaMedia";

type Cliente = Awaited<ReturnType<typeof createClient>>;

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const ambito = (a: string | null | undefined): Ambito => (a === "conjunto" ? "conjunto" : "personal");

export async function leerDatosProyeccion(supabase: Cliente, hoy: string): Promise<DatosProyeccion> {
  // Dos años de histórico bastan: la media usa los últimos 12 meses y el recuento, el año
  // natural en curso y el anterior.
  const desde = `${Number(hoy.slice(0, 4)) - 2}-01-01`;

  const [
    { data: cuentas },
    { data: movimientos },
    { data: categorias },
    { data: deudas },
    { data: inversiones },
    { data: activos },
    { data: previstos },
    { data: usuario },
  ] = await Promise.all([
    supabase
      .from("cuentas")
      .select("id, nombre, banco_nombre, ambito, saldo_actual, activa, es_remunerada, tipo_interes, periodicidad_pago_interes"),
    leerTodas(() =>
      supabase
        .from("movimientos")
        .select("fecha, importe, tipo, cuenta_id, categoria_id, subcategoria_id, repeticion")
        .gte("fecha", desde)
    ),
    supabase
      .from("categorias")
      .select("id, nombre, categoria_padre_id, no_se_repite, importe_fijo, tipo_importe_fijo, mes_importe_fijo, cuenta_importe_fijo_id"),
    supabase
      .from("deudas")
      .select("id, nombre, ambito, cuenta_id, capital_pendiente, cuota, tipo_interes, periodicidad, valor_residual, categoria_id"),
    supabase
      .from("inversiones")
      .select("id, nombre, ambito, cuenta_id, valor_actual, coste_neto, rentabilidad_anual_asumida, es_recurrente, movimiento_previsto_id"),
    supabase
      .from("inmuebles")
      .select("id, nombre, ambito, cuenta_id, valor_actual, porcentaje_propiedad, fecha_venta")
      .is("fecha_venta", null),
    supabase
      .from("movimientos_previstos")
      .select("id, descripcion, tipo, tipo_recurrencia, importe_estimado, periodicidad, fecha, cuenta_id, estado"),
    supabase.auth.getUser(),
  ]);

  // Ventana de la media: meses completos de nómina a nómina desde la fecha de inicio.
  const config = usuario.user ? await obtenerConfiguracion(supabase, usuario.user.id) : null;
  const ventana = config?.inicio_media
    ? ventanaMedia(config.inicio_media, hoy, await obtenerOpcionesMesFinanciero(supabase, config))
    : null;

  const previstoPorId = new Map((previstos ?? []).map((p) => [p.id as string, p]));

  return {
    hoy,
    ventanaMedia: ventana,
    cuentas: (cuentas ?? []).map((c) => ({
      id: c.id,
      nombre: c.banco_nombre ? `${c.banco_nombre} — ${c.nombre}` : c.nombre,
      ambito: ambito(c.ambito),
      saldo: Number(c.saldo_actual ?? 0),
      abierta: Boolean(c.activa),
      esRemunerada: Boolean(c.es_remunerada),
      tipoInteres: c.tipo_interes === null ? null : Number(c.tipo_interes),
      periodicidadPagoInteres: c.periodicidad_pago_interes ?? null,
    })),
    movimientos: (movimientos ?? []).map((m) => ({
      fecha: m.fecha,
      importe: Number(m.importe),
      tipo: m.tipo,
      cuentaId: m.cuenta_id,
      categoriaId: m.subcategoria_id ?? m.categoria_id ?? null,
      repeticion: (m.repeticion ?? "categoria") as Repeticion,
    })),
    categorias: (categorias ?? []).map((c) => ({
      id: c.id,
      nombre: c.nombre,
      padreId: c.categoria_padre_id ?? null,
      noSeRepite: Boolean(c.no_se_repite),
      importeFijo:
        c.importe_fijo !== null && c.mes_importe_fijo !== null && c.cuenta_importe_fijo_id
          ? ({
              importe: Number(c.importe_fijo),
              tipo: c.tipo_importe_fijo === "gasto" ? "gasto" : "ingreso",
              mes: Number(c.mes_importe_fijo),
              cuentaId: c.cuenta_importe_fijo_id,
            } satisfies ImporteFijo)
          : null,
    })),
    // Las categorías donde caen los intereses cobrados (por su nombre). En una cuenta
    // remunerada esos movimientos se sustituyen por la estimación mes a mes.
    categoriasIntereses: (categorias ?? []).filter((c) => normalizar(c.nombre).includes("interes")).map((c) => c.id),
    deudas: (deudas ?? []).map((d) => ({
      id: d.id,
      nombre: d.nombre,
      ambito: ambito(d.ambito),
      cuentaId: d.cuenta_id ?? null,
      capitalPendiente: Number(d.capital_pendiente ?? 0),
      cuota: Number(d.cuota ?? 0),
      tipoInteres: Number(d.tipo_interes ?? 0),
      periodicidad: d.periodicidad ?? "mensual",
      valorResidual: Number(d.valor_residual ?? 0),
      categoriaId: d.categoria_id ?? null,
    })),
    inversiones: (inversiones ?? []).map((i) => {
      const previsto = i.es_recurrente && i.movimiento_previsto_id ? previstoPorId.get(i.movimiento_previsto_id) : undefined;
      return {
        id: i.id,
        nombre: i.nombre,
        ambito: i.ambito ? ambito(i.ambito) : null,
        cuentaId: i.cuenta_id ?? null,
        valor: Number(i.valor_actual ?? i.coste_neto ?? 0),
        rentabilidadAnual: i.rentabilidad_anual_asumida === null ? null : Number(i.rentabilidad_anual_asumida),
        aportacion:
          previsto && previsto.estado === "activo" && previsto.tipo_recurrencia === "recurrente"
            ? {
                importe: Math.abs(Number(previsto.importe_estimado ?? 0)),
                periodicidad: previsto.periodicidad ?? "mensual",
                cuentaId: previsto.cuenta_id ?? null,
              }
            : null,
      };
    }),
    activos: (activos ?? []).map((a) => ({
      id: a.id,
      nombre: a.nombre,
      ambito: ambito(a.ambito),
      cuentaId: a.cuenta_id ?? null,
      valor: valorActivo(a),
    })),
    // Apuntes futuros: los previstos de una sola vez que aún no han llegado. Los previstos
    // recurrentes no entran: la previsión de ingresos y gastos sale ahora del histórico
    // (glosario v2, mejora 4), y sumarlos contaría dos veces lo mismo.
    apuntes: (previstos ?? [])
      .filter((p) => p.estado === "activo" && p.tipo !== "traspaso" && p.tipo_recurrencia === "unica_vez" && p.fecha && p.fecha >= hoy)
      .map((p) => ({
        fecha: p.fecha as string,
        importe: p.tipo === "gasto" ? -Math.abs(Number(p.importe_estimado)) : Math.abs(Number(p.importe_estimado)),
        cuentaId: p.cuenta_id ?? null,
        descripcion: p.descripcion,
      })),
  };
}
