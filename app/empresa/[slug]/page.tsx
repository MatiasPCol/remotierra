import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListaEmpleos } from "@/componentes/fila-empleo";
import { LogoEmpresa } from "@/componentes/logo-empresa";
import { Marco } from "@/componentes/marco";
import { Migas } from "@/componentes/migas";
import { CargandoTrabajos } from "@/componentes/pagina-trabajos";
import { empresasConVarias, leerEmpresa } from "@/lib/consultas";

type Props = PageProps<"/empresa/[slug]">;

/** Las que más ofertas tienen quedan listas desde la publicación; las demás se arman cuando alguien entra. */
export async function generateStaticParams() {
  return (await empresasConVarias(10)).slice(0, 60).map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const empresa = await leerEmpresa(slug);
  if (!empresa) return { title: "Esa empresa no tiene ofertas abiertas", robots: { index: false } };
  const n = empresa.empleos.length;
  return {
    title: `Trabajos remotos en ${empresa.nombre}`,
    description: `${n} ${n === 1 ? "oferta remota abierta" : "ofertas remotas abiertas"} en ${empresa.nombre} para personas de Latinoamérica: ${empresa.empleos.slice(0, 4).map((e) => e.titulo).join(", ")}.`.slice(0, 300),
    alternates: { canonical: `/empresa/${slug}` },
    robots: n < 3 ? { index: false, follow: true } : undefined,
  };
}

async function Contenido({ params }: Props) {
  const { slug } = await params;
  const empresa = await leerEmpresa(slug);
  if (!empresa) notFound();
  const n = empresa.empleos.length;
  return (
    <>
      <Migas pasos={[{ nombre: "Inicio", ruta: "/" }, { nombre: "Trabajos remotos", ruta: "/trabajos-remotos" }, { nombre: empresa.nombre, ruta: `/empresa/${slug}` }]} />
      <div className="mt-5 flex items-center gap-4">
        <LogoEmpresa url={empresa.logo} nombre={empresa.nombre} lado={64} />
        <div className="min-w-0">
          <h1 className="text-[1.65rem] wrap-anywhere sm:text-[2.2rem]">Trabajos remotos en {empresa.nombre}</h1>
          <p className="mt-1 text-lg text-tinta-2">{n === 60 ? "Sus 60 ofertas más recientes" : `${n} ${n === 1 ? "oferta abierta" : "ofertas abiertas"}`} para personas de Latinoamérica.</p>
        </div>
      </div>
      <div className="mt-7"><ListaEmpleos empleos={empresa.empleos} /></div>
    </>
  );
}

export default function Pagina(props: Props) {
  return (
    <Marco>
      <Suspense fallback={<CargandoTrabajos />}><Contenido {...props} /></Suspense>
    </Marco>
  );
}
