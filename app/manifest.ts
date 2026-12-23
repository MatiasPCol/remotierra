import type { MetadataRoute } from "next";
import { DESCRIPCION, NOMBRE } from "@/lib/sitio";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: NOMBRE,
    short_name: NOMBRE,
    description: DESCRIPCION,
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f0",
    theme_color: "#ffc629",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
