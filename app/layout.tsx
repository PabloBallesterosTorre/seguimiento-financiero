import type { Metadata } from "next";
import { Sora, Manrope } from "next/font/google";
import "./globals.css";
import { SCRIPT_PREFERENCIAS } from "@/lib/tema";

const sora = Sora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-sora",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Seguimiento Financiero",
  description: "App personal de seguimiento financiero: cuentas, movimientos, inversión, deuda y patrimonio.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // `suppressHydrationWarning`: el script de abajo añade `dark` y `menu-plegado` a <html>
    // antes de hidratar, así que su className no coincide con el del servidor a propósito.
    <html lang="es" className={`${sora.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_PREFERENCIAS }} />
      </head>
      <body className="min-h-screen bg-page font-manrope text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
