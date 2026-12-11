"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET_LOGOS, extensionLogo, validarLogo } from "@/lib/bancos";
import { mensajeParaUsuario } from "@/lib/errores";

export type ResultadoBanco = { ok: true } | { ok: false; error: string };

// Crear un banco propio (glosario v2, mejora 1). El logo lo sube el usuario; si no sube
// ninguno, la tarjeta muestra la inicial.
export async function crearBanco(formData: FormData): Promise<ResultadoBanco> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión caducada." };

  const nombre = ((formData.get("nombre") as string) ?? "").trim();
  if (!nombre) return { ok: false, error: "Escribe el nombre del banco." };

  const fichero = formData.get("logo");
  const logo = fichero instanceof File && fichero.size > 0 ? fichero : null;
  const errorLogo = validarLogo(logo);
  if (errorLogo) return { ok: false, error: errorLogo };

  const { data: creado, error } = await supabase
    .from("bancos")
    .insert({ usuario_id: user.id, nombre, es_defecto: false })
    .select("id")
    .single();
  if (error || !creado) {
    if ((error as { code?: string } | null)?.code === "23505") {
      return { ok: false, error: "Ya tienes un banco con ese nombre." };
    }
    return { ok: false, error: mensajeParaUsuario(error, "No se ha podido crear el banco.") };
  }

  if (logo) {
    const ruta = `${user.id}/${creado.id}.${extensionLogo(logo.type)}`;
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_LOGOS)
      .upload(ruta, logo, { contentType: logo.type, upsert: true });
    if (errorSubida) {
      // El banco ya existe y no se puede borrar: se queda sin logo y se avisa.
      revalidatePath("/bancos");
      return { ok: false, error: "El banco se ha creado, pero no se ha podido subir el logo." };
    }
    await supabase.from("bancos").update({ logo: ruta }).eq("id", creado.id);
  }

  revalidatePath("/bancos");
  revalidatePath("/cuentas");
  return { ok: true };
}

// Editar un banco propio: el nombre. Los del catálogo no se pueden editar (la base de datos
// lo impide). Cambiar el logo de uno propio está pendiente de que Pablo lo decida.
export async function actualizarBanco(formData: FormData): Promise<ResultadoBanco> {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const nombre = ((formData.get("nombre") as string) ?? "").trim();
  if (!id || !nombre) return { ok: false, error: "Escribe el nombre del banco." };

  const { data, error } = await supabase.from("bancos").update({ nombre }).eq("id", id).eq("es_defecto", false).select("id");
  if (error) {
    if ((error as { code?: string }).code === "23505") return { ok: false, error: "Ya tienes un banco con ese nombre." };
    return { ok: false, error: mensajeParaUsuario(error, "No se ha podido guardar el banco.") };
  }
  if (!data || data.length === 0) return { ok: false, error: "Los bancos del catálogo no se pueden editar." };

  revalidatePath("/bancos");
  revalidatePath("/cuentas");
  revalidatePath("/movimientos");
  return { ok: true };
}
