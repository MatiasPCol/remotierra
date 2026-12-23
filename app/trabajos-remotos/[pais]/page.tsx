import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Marco } from "@/componentes/marco";
import { CargandoTrabajos, PaginaTrabajos, datosDe, tituloDe } from "@/componentes/pagina-trabajos";
import { PAISES, paisDe } from "@/lib/catalogo";
import { numero } from "@/lib/formato";

type Props = PageProps<"/trabajos-remotos/[pais]">;

export const generateStaticParams = () => PAISES.map((p) => ({ pais: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pais = paisDe((await params).pais);
  if (!pais) return { title: "No encontramos esa página", robots: { index: false } };
  const { total, sinIngles } = await datosDe(pais);
  return {
    title: tituloDe(pais),
    description: `${numero(total, pais.local)} trabajos remotos que aceptan personas en ${pais.nombre}. Mira el sueldo ${pais.moneda === "USD" ? "en dólares al mes" : "en dólares y en tu moneda"}, y ${numero(sinIngles, pais.local)} ofertas en español que no mencionan inglés.`,
    alternates: { canonical: `/trabajos-remotos/${pais.slug}` },
  };
}

async function Contenido({ params }: Props) {
  const pais = paisDe((await params).pais);
  if (!pais) notFound();
  return <PaginaTrabajos pais={pais} />;
}

export default function Pagina(props: Props) {
  return (
    <Marco>
      <Suspense fallback={<CargandoTrabajos />}><Contenido {...props} /></Suspense>
    </Marco>
  );
}
