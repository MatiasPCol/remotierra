import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { DESCRIPCION, NOMBRE, URL_SITIO } from "@/lib/sitio";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--fuente", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITIO),
  title: {
    default: `${NOMBRE}: trabajos remotos que aceptan gente de Latinoamérica`,
    template: `%s | ${NOMBRE}`,
  },
  description: DESCRIPCION,
  applicationName: NOMBRE,
  openGraph: { siteName: NOMBRE, type: "website", locale: "es_419" },
  twitter: { card: "summary_large_image" },
  // Código que da Google Search Console para confirmar que la página es tuya.
  verification: process.env.GOOGLE_VERIFICACION ? { google: process.env.GOOGLE_VERIFICACION } : undefined,
};

export const viewport: Viewport = {
  themeColor: "#ffc629",
};

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={archivo.variable}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
