import type { Metadata } from "next";
import Link from "next/link";
import { Explorador } from "@/componentes/explorador";
import { Marco } from "@/componentes/marco";
import { Migas } from "@/componentes/migas";
import { PAISES } from "@/lib/catalogo";
import { buscarEmpleos, estadoDatos, leerResumen } from "@/lib/consultas";
import { numero } from "@/lib/formato";

export const metadata: Metadata = {
  title: "Trabajos remotos para Latinoamérica",
  description: "Todas las ofertas remotas que aceptan personas en al menos un país de Latinoamérica. Filtra por país, área, experiencia, jornada y sueldo.",
  alternates: { canonical: "/trabajos-remotos" },
};

export default async function Pagina() {
  const [inicial, estado, resumen] = await Promise.all([buscarEmpleos({}), estadoDatos(), leerResumen()]);
  const total = (codigo: string) => resumen.find((f) => f.pais === codigo && f.area === "todas")?.total ?? 0;
  return (
    <Marco>
      <Migas pasos={[{ nombre: "Inicio", ruta: "/" }, { nombre: "Trabajos remotos", ruta: "/trabajos-remotos" }]} />
      <h1 className="mt-4 text-[2rem] sm:text-[2.6rem]">Trabajos remotos para Latinoamérica</h1>
      <p className="mt-3 max-w-[44rem] text-lg text-tinta-2">
        {numero(estado.empleos)} ofertas de {numero(estado.empresas)} empresas aceptan personas en al menos un país de la región.
        Escoge el tuyo para ver solo las que te sirven.
      </p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {PAISES.map((p) => (
          <li key={p.codigo}>
            <Link href={`/trabajos-remotos/${p.slug}`} className="boton boton-suave min-h-11! px-3.5! font-semibold">
              {p.nombre} <span className="font-normal text-tinta-2">{numero(total(p.codigo))}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-7"><Explorador inicial={inicial} /></div>
    </Marco>
  );
}
