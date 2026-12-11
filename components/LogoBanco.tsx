import { inicialBanco } from "@/lib/bancos";

// Logo de un banco. Sin logo (un banco propio sin imagen, o uno del catálogo del que no hay
// un logo oficial), una ficha con la inicial.
export function LogoBanco({ nombre, url, tamano = 40 }: { nombre: string; url: string | null; tamano?: number }) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={tamano}
        height={tamano}
        className="shrink-0 rounded-btn bg-white object-contain p-1"
        style={{ width: tamano, height: tamano }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-btn bg-chip font-sora font-bold text-ink-secondary"
      style={{ width: tamano, height: tamano, fontSize: tamano * 0.45 }}
    >
      {inicialBanco(nombre)}
    </span>
  );
}
