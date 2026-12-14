"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mensajeParaUsuario } from "@/lib/errores";

export type ResultadoMeta = { ok: true; aviso?: string } | { ok: false; error: string };

function leerDatos(formData: FormData) {
  const nombre = ((formData.get("nombre") as string) ?? "").trim();
  const precio = Math.round(Number(formData.get("precio") ?? 0) * 100) / 100;
  const ambito = formData.get("ambito") === "conjunto" ? "conjunto" : "personal";
  return { nombre, precio, ambito };
}

function validar(d: { nombre: string; precio: number }): string | null {
  if (!d.nombre) return "Escribe qué quieres comprar.";
  if (!Number.isFinite(d.precio) || d.precio <= 0) return "El precio tiene que ser mayor que cero.";
  return null;
}

function refrescar() {
  revalidatePath("/metas");
}

// Glosario v2, mejora 5: una meta de compra. Nombre, precio (editable hasta que se compra)
// y propiedad personal o conjunta, que decide con qué fondo se compara.
export async function crearMeta(formData: FormData): Promise<ResultadoMeta> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión caducada." };
  const datos = leerDatos(formData);
  const error = validar(datos);
  if (error) return { ok: false, error };
  const { error: e } = await supabase.from("metas_compra").insert({ usuario_id: user.id, ...datos });
  if (e) return { ok: false, error: mensajeParaUsuario(e, "No se ha podido crear la meta.") };
  refrescar();
  return { ok: true };
}

export async function actualizarMeta(formData: FormData): Promise<ResultadoMeta> {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const datos = leerDatos(formData);
  const error = validar(datos);
  if (error) return { ok: false, error };
  const { error: e } = await supabase.from("metas_compra").update(datos).eq("id", id);
  if (e) return { ok: false, error: mensajeParaUsuario(e, "No se ha podido guardar la meta.") };
  refrescar();
  return { ok: true };
}

// Cancelar solo la quita de la lista: el dinero sigue en las cuentas de caprichos.
export async function cancelarMeta(formData: FormData): Promise<ResultadoMeta> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("metas_compra")
    .update({ estado: "cancelada" })
    .eq("id", formData.get("id") as string);
  if (error) return { ok: false, error: mensajeParaUsuario(error, "No se ha podido cancelar la meta.") };
  refrescar();
  return { ok: true };
}

// Marcar como comprada asociándole el gasto de la compra, que tiene que salir de una cuenta
// de caprichos (la base de datos lo comprueba). Si cuesta distinto del precio, manda el gasto.
export async function comprarMeta(formData: FormData): Promise<ResultadoMeta> {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const movimientoId = formData.get("movimiento_id") as string;
  if (!movimientoId) return { ok: false, error: "Elige el gasto de la compra." };

  const [{ data: meta }, { data: mov }] = await Promise.all([
    supabase.from("metas_compra").select("precio, ambito").eq("id", id).maybeSingle(),
    supabase.from("movimientos").select("importe, cuenta:cuentas(ambito)").eq("id", movimientoId).maybeSingle(),
  ]);
  const { error } = await supabase
    .from("metas_compra")
    .update({ estado: "comprada", movimiento_id: movimientoId })
    .eq("id", id);
  if (error) return { ok: false, error: mensajeParaUsuario(error, "No se ha podido marcar como comprada.") };

  refrescar();
  revalidatePath("/movimientos");
  const avisos: string[] = [];
  if (meta && mov) {
    const importe = -Number(mov.importe);
    if (Math.abs(importe - Number(meta.precio)) >= 0.005) {
      avisos.push(`El gasto (${importe.toFixed(2).replace(".", ",")} €) no coincide con el precio: manda el gasto.`);
    }
    const ambitoCuenta = (mov.cuenta as { ambito?: string } | null)?.ambito ?? "personal";
    if (ambitoCuenta !== meta.ambito) {
      avisos.push(
        `La meta es ${meta.ambito === "conjunto" ? "conjunta" : "personal"} y el gasto sale de una cuenta de caprichos ${ambitoCuenta === "conjunto" ? "conjunta" : "personal"}.`
      );
    }
  }
  return avisos.length ? { ok: true, aviso: avisos.join(" ") } : { ok: true };
}
