import Link from "next/link";
import { URL_SITIO } from "@/lib/sitio";
import { DatosGoogle } from "./datos-google";

/** Ruta de regreso: Inicio / Trabajos remotos / Colombia. También se la cuenta a Google. */
export function Migas({ pasos }: { pasos: { nombre: string; ruta: string }[] }) {
  return (
    <>
      <nav aria-label="Dónde estás" className="text-sm text-tinta-2">
        <ol className="flex flex-wrap gap-x-2">
          {pasos.map((p, i) => (
            <li key={p.ruta} className="flex gap-x-2">
              {i > 0 && <span aria-hidden>/</span>}
              {i < pasos.length - 1 ? <Link href={p.ruta} className="hover:underline">{p.nombre}</Link> : <span aria-current="page">{p.nombre}</span>}
            </li>
          ))}
        </ol>
      </nav>
      <DatosGoogle
        datos={{
          "@type": "BreadcrumbList",
          itemListElement: pasos.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.nombre, item: `${URL_SITIO}${p.ruta}` })),
        }}
      />
    </>
  );
}
