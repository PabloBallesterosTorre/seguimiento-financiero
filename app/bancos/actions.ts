"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { BUCKET_LOGOS, extensionLogo, validarLogo } from "@/lib/bancos";
import { mensajeParaUsuario } from "@/lib/errores";

export type ResultadoBanco = { ok: true } | { ok: false; error: string };

type Cliente = Awaited<ReturnType<typeof createClient>>;

// Sube el logo a la carpeta del usuario con un nombre nuevo cada vez (así el navegador no
// enseña el anterior de caché) y devuelve su ruta.
async function subirLogo(supabase: Cliente, usuarioId: string, bancoId: string, logo: File) {
  const ruta = `${usuarioId}/${bancoId}-${Date.now()}.${extensionLogo(logo.type)}`;
  const { error } = await supabase.storage.from(BUCKET_LOGOS).upload(ruta, logo, { contentType: logo.type });
  return error ? null : ruta;
}

function leerLogo(formData: FormData): File | null {
  const fichero = formData.get("logo");
  return fichero instanceof File && fichero.size > 0 ? fichero : null;
}

// Crear un banco propio (glosario v2, mejora 1). El logo es obligatorio: sin él no se crea
// (la base de datos también lo exige). Se sube primero y el banco se crea ya con su ruta;
// si el alta falla, el fichero subido se borra.
export async function crearBanco(formData: FormData): Promise<ResultadoBanco> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión caducada." };

  const nombre = ((formData.get("nombre") as string) ?? "").trim();
  if (!nombre) return { ok: false, error: "Escribe el nombre del banco." };

  const logo = leerLogo(formData);
  if (!logo) return { ok: false, error: "Sube el logo del banco: es obligatorio." };
  const errorLogo = validarLogo(logo);
  if (errorLogo) return { ok: false, error: errorLogo };

  const id = crypto.randomUUID();
  const ruta = await subirLogo(supabase, user.id, id, logo);
  if (!ruta) return { ok: false, error: "No se ha podido subir el logo. El banco no se ha creado." };

  const { error } = await supabase.from("bancos").insert({ id, usuario_id: user.id, nombre, logo: ruta, es_defecto: false });
  if (error) {
    await supabase.storage.from(BUCKET_LOGOS).remove([ruta]);
    if ((error as { code?: string }).code === "23505") {
      return { ok: false, error: "Ya tienes un banco con ese nombre." };
    }
    return { ok: false, error: mensajeParaUsuario(error, "No se ha podido crear el banco.") };
  }

  revalidatePath("/bancos");
  revalidatePath("/cuentas");
  return { ok: true };
}

// Editar un banco propio: el nombre y, si se sube uno nuevo, el logo (glosario v2, mejora 1).
// El logo nunca puede quedar vacío: si no se sube ninguno, se mantiene el que tenía. Los del
// catálogo no se pueden editar (la base de datos lo impide).
export async function actualizarBanco(formData: FormData): Promise<ResultadoBanco> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión caducada." };

  const id = formData.get("id") as string;
  const nombre = ((formData.get("nombre") as string) ?? "").trim();
  if (!id || !nombre) return { ok: false, error: "Escribe el nombre del banco." };

  const { data: actual } = await supabase.from("bancos").select("logo, es_defecto").eq("id", id).maybeSingle();
  if (!actual || actual.es_defecto) return { ok: false, error: "Los bancos del catálogo no se pueden editar." };

  const logo = leerLogo(formData);
  const errorLogo = validarLogo(logo);
  if (errorLogo) return { ok: false, error: errorLogo };
  let rutaNueva: string | null = null;
  if (logo) {
    rutaNueva = await subirLogo(supabase, user.id, id, logo);
    if (!rutaNueva) return { ok: false, error: "No se ha podido subir el logo nuevo. No se ha cambiado nada." };
  }

  const { data, error } = await supabase
    .from("bancos")
    .update({ nombre, ...(rutaNueva ? { logo: rutaNueva } : {}) })
    .eq("id", id)
    .eq("es_defecto", false)
    .select("id");
  if (error || !data || data.length === 0) {
    if (rutaNueva) await supabase.storage.from(BUCKET_LOGOS).remove([rutaNueva]);
    if ((error as { code?: string } | null)?.code === "23505") return { ok: false, error: "Ya tienes un banco con ese nombre." };
    if (!error) return { ok: false, error: "Los bancos del catálogo no se pueden editar." };
    return { ok: false, error: mensajeParaUsuario(error, "No se ha podido guardar el banco.") };
  }

  // El logo anterior ya no lo usa nadie: se borra (solo si era un fichero subido por el usuario).
  const anterior = actual.logo as string | null;
  if (rutaNueva && anterior && anterior.startsWith(`${user.id}/`)) {
    await supabase.storage.from(BUCKET_LOGOS).remove([anterior]);
  }

  revalidatePath("/bancos");
  revalidatePath("/cuentas");
  revalidatePath("/movimientos");
  return { ok: true };
}
