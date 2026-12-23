import type { Metadata } from "next";
import Link from "next/link";
import { DatosGoogle } from "@/componentes/datos-google";
import { Encabezado } from "@/componentes/encabezado";
import { FormularioInicio, RecientesPais, type Conteos } from "@/componentes/inicio";
import { Pie } from "@/componentes/pie";
import { PAISES } from "@/lib/catalogo";
import { leerResumen, recientes } from "@/lib/consultas";
import { numero } from "@/lib/formato";
import { DESCRIPCION, LEMA, NOMBRE, URL_SITIO } from "@/lib/sitio";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function PaginaInicio() {
  const [resumen, ultimas] = await Promise.all([leerResumen(), recientes("colombia")]);
  const slugs = Object.fromEntries(PAISES.map((p) => [p.codigo, p.slug]));
  const conteos: Conteos = {};
  for (const f of resumen) {
    (conteos[slugs[f.pais]] ??= {})[f.area] = [f.total, f.sin_ingles, f.con_sueldo, f.usd_p25 ?? 0, f.usd_p50 ?? 0, f.usd_p75 ?? 0];
  }
  const porPais = PAISES.map((p) => ({ ...p, total: conteos[p.slug]?.todas?.[0] ?? 0 })).sort((a, b) => b.total - a.total);

  return (
    <>
      <DatosGoogle
        datos={{
          "@graph": [
            { "@type": "WebSite", "@id": `${URL_SITIO}/#sitio`, name: NOMBRE, url: `${URL_SITIO}/`, inLanguage: "es", description: DESCRIPCION, publisher: { "@id": `${URL_SITIO}/#organizacion` } },
            { "@type": "Organization", "@id": `${URL_SITIO}/#organizacion`, name: NOMBRE, url: `${URL_SITIO}/`, logo: `${URL_SITIO}/logo.png` },
          ],
        }}
      />
      <div className="bg-sol text-carbon">
        <Encabezado sobreSol />
        <div className="ancho grid items-end gap-x-14 gap-y-8 pt-5 pb-12 lg:grid-cols-[1.35fr_1fr] lg:pt-8 lg:pb-16">
          <div>
            <h1 className="cartel" aria-label={LEMA}>
              <span aria-hidden style={{ fontSize: "13.85cqi", fontStretch: "88%", fontWeight: 850 }}>Trabaja para</span>
              <span aria-hidden style={{ fontSize: "16.85cqi", fontStretch: "105%", fontWeight: 900 }}>el mundo</span>
              <span aria-hidden style={{ fontSize: "15.15cqi", fontStretch: "70%", fontWeight: 800 }}>desde tu tierra</span>
            </h1>
            <p className="mt-6 max-w-[36rem] text-lg leading-relaxed">
              Reunimos trabajos remotos de todo el mundo y te mostramos solo los que aceptan gente de tu país, con el sueldo en tu moneda.
            </p>
          </div>
          <FormularioInicio conteos={conteos} />
        </div>
      </div>

      <main className="ancho grow">
        <RecientesPais inicial={ultimas} conteos={conteos} />

        <section aria-labelledby="paises" className="mt-16">
          <h2 id="paises" className="text-2xl">Trabajos remotos por país</h2>
          <ul className="mt-4 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {porPais.map((p) => (
              <li key={p.codigo} className="border-t border-linea">
                <Link href={`/trabajos-remotos/${p.slug}`} className="flex min-h-12 items-center justify-between gap-4 hover:underline">
                  <span className="font-semibold">{p.nombre}</span>
                  <span className="tabular-nums text-tinta-2">{numero(p.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="preguntas" className="mt-16 grid gap-x-14 gap-y-6 lg:grid-cols-[1fr_1.8fr]">
          <h2 id="preguntas" className="text-2xl">Lo que casi todos preguntan</h2>
          <div>
            <Pregunta titulo="¿Cómo sé que de verdad me aceptan?">
              Cada empresa dice de qué países recibe gente. Leemos esa lista y te dejamos solo las ofertas que incluyen tu país o que
              aceptan personas de cualquier lugar. Si una oferta es de un solo país y su aviso no dice que el trabajo sea remoto, no la mostramos.
            </Pregunta>
            <Pregunta titulo="¿Necesito inglés?">
              Muchas empresas lo piden, pero no todas. Marca “En español y sin mencionar inglés” y verás los avisos escritos en español que
              no lo nombran.
            </Pregunta>
            <Pregunta titulo="¿Cuánto cuesta?">
              Nada. Tampoco pagues por postularte en ninguna otra parte: si alguien te pide plata para darte un trabajo, es una estafa.
            </Pregunta>
            <Pregunta titulo="¿Tengo que crear una cuenta?">
              No. Lo que guardas queda en tu lista privada, sin correo ni contraseña, y la puedes abrir también en el celular con un enlace.
            </Pregunta>
            <Pregunta titulo="¿De dónde salen las ofertas?">
              De Himalayas y Jobicy, dos portales de trabajo remoto. Las revisamos todo el día y quitamos las que cierran. Para postularte
              vas a la publicación original. <Link href="/como-funciona" className="enlace">Así funciona</Link>.
            </Pregunta>
          </div>
        </section>
      </main>
      <Pie />
    </>
  );
}

function Pregunta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-linea py-1 last:border-b">
      <summary className="flex min-h-12 list-none items-center justify-between gap-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
        {titulo}
        <span aria-hidden className="text-2xl leading-none font-normal text-tinta-2 group-open:rotate-45">+</span>
      </summary>
      <p className="max-w-[42rem] pb-4">{children}</p>
    </details>
  );
}
