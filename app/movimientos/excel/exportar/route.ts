import { NextResponse, type NextRequest } from "next/server";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/server";
import { leerTodas } from "@/lib/supabase/leerTodas";
import { filasExportacion } from "@/lib/edicionExcel";
import { aMovimientoExcel, leerCategoriasExcel, SELECT_MOVIMIENTO_EXCEL } from "@/lib/edicionExcelServidor";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPOS = ["ingreso", "gasto", "traspaso", "inversion"];

// Exporta los movimientos a Excel (glosario v2, mejora 7): todos, o los de los filtros del
// formulario (cuenta, categoría con sus subcategorías, fechas y tipo).
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const p = request.nextUrl.searchParams;
  const cuenta = UUID.test(p.get("cuenta") ?? "") ? p.get("cuenta") : null;
  // Validada: va dentro del filtro `or` de PostgREST.
  const categoria = UUID.test(p.get("categoria") ?? "") ? p.get("categoria") : null;
  const desde = FECHA.test(p.get("desde") ?? "") ? p.get("desde") : null;
  const hasta = FECHA.test(p.get("hasta") ?? "") ? p.get("hasta") : null;
  const tipo = TIPOS.includes(p.get("tipo") ?? "") ? p.get("tipo") : null;

  const categorias = await leerCategoriasExcel(supabase);
  const deCategoria = categoria
    ? [categoria, ...categorias.filter((c) => c.categoria_padre_id === categoria).map((c) => c.id)]
    : null;

  const { data, error } = await leerTodas(() => {
    let q = supabase.from("movimientos").select(SELECT_MOVIMIENTO_EXCEL);
    if (cuenta) q = q.eq("cuenta_id", cuenta);
    if (deCategoria) q = q.or(`categoria_id.in.(${deCategoria.join(",")}),subcategoria_id.in.(${deCategoria.join(",")})`);
    if (desde) q = q.gte("fecha", desde);
    if (hasta) q = q.lte("fecha", hasta);
    if (tipo) q = q.eq("tipo", tipo);
    return q;
  });
  if (error) {
    console.error("exportar movimientos", error);
    return new NextResponse("No se han podido leer los movimientos.", { status: 500 });
  }

  const movimientos = (data as unknown as Parameters<typeof aMovimientoExcel>[0][])
    .map(aMovimientoExcel)
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  const hoja = XLSX.utils.aoa_to_sheet(filasExportacion(movimientos, categorias));
  hoja["!cols"] = [{ wch: 38 }, { wch: 11 }, { wch: 28 }, { wch: 10 }, { wch: 11 }, { wch: 45 }, { wch: 24 }, { wch: 24 }];
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Movimientos");
  const buffer = XLSX.write(libro, { type: "buffer", bookType: "xlsx" }) as Buffer;

  const hoy = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="movimientos-${hoy}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
