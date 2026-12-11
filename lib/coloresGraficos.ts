// Colores para Recharts. Las props de SVG (`stroke`, `fill`) aceptan `var(...)`, así que los
// gráficos siguen la paleta del tema activo sin volver a pintarse al cambiarlo (M-01).
// Antes eran hex fijos copiados de tailwind.config, que en oscuro dejaban rejillas casi
// blancas y etiquetas ilegibles.
export const COLOR = {
  rejilla: "rgb(var(--color-gridline))",
  eje: "rgb(var(--color-ink-tertiary))",
  acento: "rgb(var(--color-accent))",
  exito: "rgb(var(--color-success))",
  peligro: "rgb(var(--color-danger))",
  prevision: "rgb(var(--color-forecast))",
  real: "rgb(var(--color-actual))",
  serieAzul: "rgb(var(--color-serie-azul))",
  superficie: "rgb(var(--color-surface))",
} as const;
