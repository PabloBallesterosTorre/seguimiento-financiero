import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// Los colores son variables CSS (definidas en app/globals.css) en vez de hex fijos: así un
// mismo `bg-surface` vale blanco en el tema claro y gris carbón en el oscuro sin tocar ni
// una clase en las pantallas (M-01). Los que se usan con opacidad (`bg-ink/90`,
// `bg-success/12`…) guardan los canales RGB sueltos para que `<alpha-value>` funcione; los
// que ya llevan transparencia de serie (bordes, acento suave) guardan el color entero.
const rgb = (nombre: string) => `rgb(var(--color-${nombre}) / <alpha-value>)`;
const completo = (nombre: string) => `var(--color-${nombre})`;

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: rgb("page"),
        foreground: rgb("ink"),
        page: rgb("page"),
        sidebar: rgb("sidebar"),
        surface: rgb("surface"),
        ink: rgb("ink"),
        // Texto sobre un fondo `bg-ink` (botones primarios, pestañas activas). En claro es
        // blanco; en oscuro el botón pasa a ser blanco roto y el texto tiene que oscurecerse.
        "on-ink": rgb("on-ink"),
        "ink-secondary": rgb("ink-secondary"),
        "ink-tertiary": rgb("ink-tertiary"),
        accent: rgb("accent"),
        "accent-hover": rgb("accent-hover"),
        "accent-soft": completo("accent-soft"),
        success: rgb("success"),
        danger: rgb("danger"),
        warning: rgb("warning"),
        "apartado-ahorro": rgb("apartado-ahorro"),
        "apartado-inversion": rgb("apartado-inversion"),
        forecast: rgb("forecast"),
        actual: rgb("actual"),
        capricho: rgb("capricho"),
        "capricho-soft": completo("capricho-soft"),
        border: completo("border"),
        "border-strong": completo("border-strong"),
        divider: rgb("divider"),
        gridline: rgb("gridline"),
        chip: rgb("chip"),
        field: rgb("field"),
        faint: rgb("faint"),
      },
      fontFamily: {
        sora: ["var(--font-sora)", "sans-serif"],
        manrope: ["var(--font-manrope)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      borderRadius: {
        card: "12px",
        btn: "8px",
      },
      boxShadow: {
        card: "var(--sombra-card)",
      },
    },
  },
  plugins: [
    // `plegado:` aplica cuando el menú lateral está plegado (clase `menu-plegado` en
    // <html>, que pone el script de layout.tsx antes de pintar). Solo afecta a lo que está
    // dentro de un `[data-plegable]`: el panel deslizante del móvil comparte componentes
    // con el menú de escritorio pero nunca se pliega.
    plugin(({ addVariant }) => {
      addVariant("plegado", [".menu-plegado [data-plegable]&", ".menu-plegado [data-plegable] &"]);
    }),
  ],
};

export default config;
