import Link from "next/link";
import { AREAS, areaDe, type Area, type Pais } from "@/lib/catalogo";
import { buscarEmpleos, leerResumen } from "@/lib/consultas";
import { numero as conPuntos } from "@/lib/formato";
import { Explorador } from "./explorador";
import { Migas } from "./migas";
import { Sueldos, filasDeSueldo } from "./sueldos";

/** Con menos ofertas que esto, la página existe pero no se le ofrece a Google. */
export const MINIMO_PARA_GOOGLE = 5;

export function tituloDe(pais: Pais, area?: Area) {
  return area ? `Trabajos remotos de ${area.frase} en ${pais.nombre}` : `Trabajos remotos en ${pais.nombre}`;
}

export async function datosDe(pais: Pais, area?: Area) {
  const filas = (await leerResumen()).filter((f) => f.pais === pais.codigo);
  const fila = filas.find((f) => f.area === (area?.slug ?? "todas"));
  return { filas, total: fila?.total ?? 0, nuevos: fila?.nuevos ?? 0, sinIngles: fila?.sin_ingles ?? 0, mitad: (fila?.con_sueldo ?? 0) >= 10 ? fila!.usd_p50 : null };
}

/** Contenido de las páginas de un país, con o sin área. */
export async function PaginaTrabajos({ pais, area }: { pais: Pais; area?: Area }) {
  const [inicial, d] = await Promise.all([buscarEmpleos({ pais: pais.slug, area: area?.slug }), datosDe(pais, area)]);
  const base = `/trabajos-remotos/${pais.slug}`;
  const numero = (n: number) => conPuntos(n, pais.local);
  const otras = d.filas.filter((f) => f.area !== "todas" && f.area !== area?.slug);

  return (
    <>
      <Migas
        pasos={[
          { nombre: "Inicio", ruta: "/" },
          { nombre: "Trabajos remotos", ruta: "/trabajos-remotos" },
          { nombre: pais.nombre, ruta: base },
          ...(area ? [{ nombre: area.nombre, ruta: `${base}/${area.slug}` }] : []),
        ]}
      />
      <h1 className="mt-4 text-[2rem] sm:text-[2.6rem]">{tituloDe(pais, area)}</h1>
      <p className="mt-3 max-w-[44rem] text-lg text-tinta-2">
        <strong className="text-tinta">{numero(inicial.total)} {inicial.total === 1 ? "oferta acepta" : "ofertas aceptan"} personas en {pais.nombre}</strong>
        {area && <>, con cargos de {area.cargos}</>}.
        {d.nuevos > 0 && <> {numero(d.nuevos)} {d.nuevos === 1 ? "se publicó" : "se publicaron"} en los últimos siete días.</>}
        {d.sinIngles > 0 && <> {numero(d.sinIngles)} {d.sinIngles === 1 ? "está en español y no menciona" : "están en español y no mencionan"} inglés.</>}
        {d.mitad && <> La mitad de las que publican sueldo pagan más de US${numero(d.mitad)} al mes.</>}
      </p>

      <div className="mt-7"><Explorador inicial={inicial} pais={pais.slug} area={area?.slug} /></div>

      <Sueldos filas={filasDeSueldo(d.filas)} total={d.filas.find((f) => f.area === "todas")?.con_sueldo ?? 0} pais={pais} resaltar={area?.slug} />

      {otras.length > 0 && (
        <section aria-labelledby="areas" className="mt-16">
          <h2 id="areas" className="text-2xl">{area ? `Otras áreas en ${pais.nombre}` : `Áreas con trabajo remoto en ${pais.nombre}`}</h2>
          <ul className="mt-4 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.filter((a) => otras.some((f) => f.area === a.slug)).map((a) => (
              <li key={a.slug} className="border-t border-linea">
                <Link href={`${base}/${a.slug}`} className="flex min-h-12 items-center justify-between gap-4 hover:underline">
                  <span className="font-semibold">{areaDe(a.slug)!.nombre}</span>
                  <span className="tabular-nums text-tinta-2">{numero(otras.find((f) => f.area === a.slug)!.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function CargandoTrabajos() {
  return (
    <div aria-hidden className="space-y-5">
      <div className="h-5 w-56 rounded bg-linea" />
      <div className="h-11 w-full max-w-xl rounded bg-linea" />
      <div className="h-40 rounded-lg bg-linea/60" />
      <div className="h-96 rounded-lg bg-linea/40" />
    </div>
  );
}
