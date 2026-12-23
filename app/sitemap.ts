import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { MINIMO_PARA_GOOGLE } from "@/componentes/pagina-trabajos";
import { PAISES } from "@/lib/catalogo";
import { empresasConVarias, estadoDatos, leerResumen } from "@/lib/consultas";
import { URL_SITIO } from "@/lib/sitio";

/** El mapa que Google lee para encontrar todas las páginas. Solo lleva las que tienen contenido propio. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const [resumen, empresas, estado] = await Promise.all([leerResumen(), empresasConVarias(3), estadoDatos()]);
  const fecha = estado.actualizado ?? undefined;
  const slug = Object.fromEntries(PAISES.map((p) => [p.codigo, p.slug]));
  const url = (ruta: string) => ({ url: `${URL_SITIO}${ruta}`, lastModified: fecha });
  return [
    url("/"),
    url("/trabajos-remotos"),
    ...PAISES.map((p) => url(`/trabajos-remotos/${p.slug}`)),
    ...resumen.filter((f) => f.area !== "todas" && f.total >= MINIMO_PARA_GOOGLE).map((f) => url(`/trabajos-remotos/${slug[f.pais]}/${f.area}`)),
    ...empresas.map((e) => url(`/empresa/${e.slug}`)),
    { url: `${URL_SITIO}/como-funciona` },
    { url: `${URL_SITIO}/privacidad` },
  ];
}
