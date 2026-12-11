// Bancos (glosario v2, mejora 1): catálogo por defecto con su logo, más los que crea cada
// usuario, con el logo que él sube al almacenamiento privado `logos-bancos`.

import type { createClient } from "@/lib/supabase/server";

type Cliente = Awaited<ReturnType<typeof createClient>>;

export type Banco = {
  id: string;
  nombre: string;
  logo: string | null;
  es_defecto: boolean;
  orden: number | null;
  usuario_id: string | null;
};

export type BancoConLogo = Banco & { logoUrl: string | null };

export const BUCKET_LOGOS = "logos-bancos";
export const TIPOS_LOGO = ["image/png", "image/jpeg", "image/webp"] as const;
export const TAMANO_MAX_LOGO = 512 * 1024;

// Comprueba el fichero del logo antes de subirlo. El almacenamiento también lo limita (tipo
// y tamaño), pero así el usuario recibe un motivo claro.
export function validarLogo(fichero: { type: string; size: number } | null): string | null {
  if (!fichero || fichero.size === 0) return null;
  if (!(TIPOS_LOGO as readonly string[]).includes(fichero.type)) return "El logo tiene que ser una imagen PNG, JPEG o WebP.";
  if (fichero.size > TAMANO_MAX_LOGO) return "El logo no puede pasar de 512 KB.";
  return null;
}

export function extensionLogo(tipo: string): string {
  return tipo === "image/jpeg" ? "jpg" : tipo === "image/webp" ? "webp" : "png";
}

// Primero el catálogo, en su orden; después los bancos del usuario por nombre.
export function ordenarBancos<T extends Pick<Banco, "es_defecto" | "orden" | "nombre">>(bancos: T[]): T[] {
  return [...bancos].sort((a, b) => {
    if (a.es_defecto !== b.es_defecto) return a.es_defecto ? -1 : 1;
    if (a.es_defecto) return (a.orden ?? 999) - (b.orden ?? 999);
    return a.nombre.localeCompare(b.nombre, "es");
  });
}

export function inicialBanco(nombre: string): string {
  return (nombre.trim()[0] ?? "?").toUpperCase();
}

export async function leerBancos(supabase: Cliente): Promise<BancoConLogo[]> {
  const { data } = await supabase.from("bancos").select("id, nombre, logo, es_defecto, orden, usuario_id");
  const bancos = ordenarBancos((data ?? []) as Banco[]);

  // Los logos subidos por el usuario son privados: se sirven con un enlace firmado que
  // caduca en una hora.
  const rutas = bancos.filter((b) => !b.es_defecto && b.logo).map((b) => b.logo as string);
  const firmadas = new Map<string, string>();
  if (rutas.length > 0) {
    const { data: urls } = await supabase.storage.from(BUCKET_LOGOS).createSignedUrls(rutas, 3600);
    for (const u of urls ?? []) if (u.path && u.signedUrl) firmadas.set(u.path, u.signedUrl);
  }

  return bancos.map((b) => ({
    ...b,
    logoUrl: !b.logo ? null : b.es_defecto ? b.logo : firmadas.get(b.logo) ?? null,
  }));
}
