import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Marco } from "@/componentes/marco";
import { CargandoTrabajos, MINIMO_PARA_GOOGLE, PaginaTrabajos, datosDe, tituloDe } from "@/componentes/pagina-trabajos";
import { AREAS, PAISES, areaDe, paisDe } from "@/lib/catalogo";
import { numero } from "@/lib/formato";

type Props = PageProps<"/trabajos-remotos/[pais]/[area]">;

export const generateStaticParams = () => PAISES.flatMap((p) => AREAS.map((a) => ({ pais: p.slug, area: a.slug })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const [pais, area] = [paisDe(p.pais), areaDe(p.area)];
  if (!pais || !area) return { title: "No encontramos esa página", robots: { index: false } };
  const { total, mitad } = await datosDe(pais, area);
  return {
    title: tituloDe(pais, area),
    description: `${numero(total, pais.local)} trabajos remotos de ${area.frase} que aceptan personas en ${pais.nombre}: ${area.cargos}.${mitad ? ` La mitad paga más de US$${numero(mitad, pais.local)} al mes.` : ""}`,
    alternates: { canonical: `/trabajos-remotos/${pais.slug}/${area.slug}` },
    robots: total < MINIMO_PARA_GOOGLE ? { index: false, follow: true } : undefined,
  };
}

async function Contenido({ params }: Props) {
  const p = await params;
  const [pais, area] = [paisDe(p.pais), areaDe(p.area)];
  if (!pais || !area) notFound();
  return <PaginaTrabajos pais={pais} area={area} />;
}

export default function Pagina(props: Props) {
  return (
    <Marco>
      <Suspense fallback={<CargandoTrabajos />}><Contenido {...props} /></Suspense>
    </Marco>
  );
}
