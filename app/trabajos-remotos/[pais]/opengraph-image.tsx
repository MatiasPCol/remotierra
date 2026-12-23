import { PAISES, paisDe } from "@/lib/catalogo";
import { leerResumen } from "@/lib/consultas";
import { numero } from "@/lib/formato";
import { MEDIDAS, imagenCompartir } from "@/lib/imagen-compartir";

export const alt = "Trabajos remotos por país";
export const size = MEDIDAS;
export const contentType = "image/png";

export const generateStaticParams = () => PAISES.map((p) => ({ pais: p.slug }));

export default async function Imagen({ params }: { params: Promise<{ pais: string }> }) {
  const pais = paisDe((await params).pais);
  const total = (await leerResumen()).find((f) => f.pais === pais?.codigo && f.area === "todas")?.total ?? 0;
  const nombre = pais?.nombre ?? "Latinoamérica";
  return imagenCompartir(
    [
      { texto: "Trabajos", letra: "ancha", alto: 148 },
      { texto: "remotos en", letra: "media", alto: 150 },
      { texto: nombre, letra: "angosta", alto: Math.min(190, 2080 / nombre.length) },
    ],
    `${numero(total, pais?.local)} ofertas aceptan tu país`,
  );
}
