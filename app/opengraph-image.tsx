import { MEDIDAS, imagenCompartir } from "@/lib/imagen-compartir";
import { LEMA } from "@/lib/sitio";

export const alt = LEMA;
export const size = MEDIDAS;
export const contentType = "image/png";

export default function Imagen() {
  return imagenCompartir(
    [
      { texto: "Trabaja para", letra: "media", alto: 148 },
      { texto: "el mundo", letra: "ancha", alto: 154 },
      { texto: "desde tu tierra", letra: "angosta", alto: 152 },
    ],
    "Trabajos remotos que sí te aceptan",
  );
}
