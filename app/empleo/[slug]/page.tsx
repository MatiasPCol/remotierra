import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { BotonGuardar } from "@/componentes/boton-guardar";
import { Elegible } from "@/componentes/elegible";
import { ListaEmpleos } from "@/componentes/fila-empleo";
import { LogoEmpresa } from "@/componentes/logo-empresa";
import { Marco } from "@/componentes/marco";
import { CargandoTrabajos } from "@/componentes/pagina-trabajos";
import { FUENTES, NIVELES, PAISES, TIPOS, areaDe, paisDeCodigo } from "@/lib/catalogo";
import { aQuienAcepta, leerEmpleo, leerTasas, parecidos, type Detalle } from "@/lib/consultas";
import { haceCuanto, horasUtc, idDeRuta, nombreUtc, rango, rutaEmpleo, sueldoPublicado } from "@/lib/formato";
import { URL_SITIO } from "@/lib/sitio";

type Props = PageProps<"/empleo/[slug]">;

async function empleoDe(params: Props["params"]) {
  const { slug } = await params;
  const id = idDeRuta(slug);
  return { slug, e: id ? await leerEmpleo(id) : null };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { e } = await empleoDe(params);
  if (!e) return { title: "Esta oferta ya no está", robots: { index: false } };
  const sueldo = sueldoPublicado(e);
  return {
    title: `${e.titulo} en ${e.empresa}`,
    description: `${aQuienAcepta(e)}.${sueldo ? ` ${sueldo}.` : ""} ${e.resumen}`.slice(0, 300),
    alternates: { canonical: rutaEmpleo(e) },
    // El aviso completo es de la fuente original: a Google se le deja la de ellos y se le pide seguir los enlaces de esta.
    robots: { index: false, follow: true },
  };
}

/** Diferencia con UTC de cada país. Se guarda una hora porque algunos cambian de horario en el año. */
async function desfases(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("hours");
  const ahora = new Date();
  return Object.fromEntries(PAISES.map((p) => [p.slug, horasUtc(p.zona, ahora)]));
}

async function publicado(fecha: string): Promise<string> {
  "use cache";
  cacheLife("hours");
  return haceCuanto(fecha, Date.now());
}

const nombres = new Intl.DisplayNames(["es"], { type: "region" });

function Lugares({ e }: { e: Detalle }) {
  if (e.mundial) return <p>Personas de cualquier país.</p>;
  const latam = e.paises.map(paisDeCodigo).filter((p) => p !== undefined).map((p) => p.nombre);
  const resto = [...e.paises.filter((c) => !paisDeCodigo(c)).map((c) => nombres.of(c) ?? c), ...e.regiones];
  const orden = (a: string, b: string) => a.localeCompare(b, "es");
  return (
    <>
      <p>{latam.sort(orden).join(", ")}.</p>
      {resto.length > 0 && (
        <details className="mt-1">
          <summary className="enlace">Y {resto.length} {resto.length === 1 ? "lugar" : "lugares"} más</summary>
          <p className="mt-1 text-tinta-2">{resto.sort(orden).join(", ")}.</p>
        </details>
      )}
    </>
  );
}

/** Junta zonas seguidas: [-8,-7,-6,-3] -> "UTC−8 a UTC−6 y UTC−3". */
function zonas(husos: number[]): string {
  const orden = [...new Set(husos)].sort((a, b) => a - b);
  const tramos: [number, number][] = [];
  for (const h of orden) {
    const ultimo = tramos.at(-1);
    if (ultimo && h - ultimo[1] <= 1) ultimo[1] = h;
    else tramos.push([h, h]);
  }
  const textos = tramos.map(([a, b]) => (a === b ? nombreUtc(a) : `${nombreUtc(a)} a ${nombreUtc(b)}`));
  return new Intl.ListFormat("es", { type: "conjunction" }).format(textos);
}

async function Contenido({ params }: Props) {
  const { slug, e } = await empleoDe(params);
  if (!e) notFound();
  const ruta = rutaEmpleo(e);
  if (ruta !== `/empleo/${slug}`) permanentRedirect(ruta);

  const [similares, tasas, horas, cuando] = await Promise.all([parecidos(e.id), leerTasas(), desfases(), publicado(e.publicado_en.toISOString())]);
  const fuente = FUENTES[e.fuente];
  const sueldo = sueldoPublicado(e);
  const area = areaDe(e.areas[0]);
  const { sueldo_min, sueldo_max, sueldo_moneda, sueldo_periodo, usd_mes_min, usd_mes_max } = e;
  const compartir = `https://wa.me/?text=${encodeURIComponent(`${e.titulo} en ${e.empresa}: trabajo remoto\n${URL_SITIO}${ruta}`)}`;

  return (
    <>
      <p className="text-sm"><Link href="/trabajos-remotos" className="hover:underline">← Trabajos remotos</Link></p>

      {e.cerrado && (
        <p className="mt-4 rounded-md bg-sol-suave px-4 py-3 font-semibold">Esta oferta ya cerró. Abajo hay otras parecidas que siguen abiertas.</p>
      )}

      <header className="mt-5 flex gap-4 sm:gap-5">
        <LogoEmpresa url={e.logo_url} nombre={e.empresa} lado={64} />
        <div className="min-w-0">
          <h1 className="text-[1.65rem] wrap-anywhere sm:text-[2.2rem]">{e.titulo}</h1>
          <p className="mt-1.5 text-lg">
            <Link href={`/empresa/${e.empresa_slug}`} className="enlace font-semibold">{e.empresa}</Link>
            <span className="text-tinta-2"> · Publicada {cuando}</span>
          </p>
        </div>
      </header>

      <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[1fr_21rem]">
        <aside aria-label="Resumen de la oferta" className="lg:order-2">
          <div className="rounded-lg border border-linea bg-panel p-5 lg:sticky lg:top-5">
            <Elegible
              mundial={e.mundial}
              paises={e.paises}
              husos={e.husos}
              sueldo={{ sueldo_min, sueldo_max, sueldo_moneda, sueldo_periodo, usd_mes_min, usd_mes_max }}
              tasas={tasas}
              desfases={horas}
              postular={e.cerrado ? undefined : { url: e.url_postular, fuente: fuente.nombre }}
            />
            <div className="mt-2.5"><BotonGuardar id={e.id} titulo={e.titulo} conTexto /></div>
            <p className="mt-3 text-center"><a href={compartir} target="_blank" rel="noopener" className="enlace">Compartir por WhatsApp</a></p>
          </div>
        </aside>

        <div className="min-w-0">
          <dl className="grid gap-x-8 gap-y-5 border-y border-linea py-6 sm:grid-cols-2">
            <Dato nombre="Sueldo">
              {sueldo ? <strong>{sueldo}</strong> : "La empresa no lo publica"}
              {sueldo && !sueldo_periodo && <span className="block text-tinta-2">El aviso no dice cada cuánto lo pagan.</span>}
              {sueldo && sueldo_periodo === "ano" && (
                <span className="block text-tinta-2">{rango(sueldo_min, sueldo_max, sueldo_moneda!, "es-CO")} al año</span>
              )}
            </Dato>
            <Dato nombre="Jornada">{e.tipo === "otro" ? "No la especifican" : TIPOS[e.tipo]}</Dato>
            <Dato nombre="Experiencia">{e.niveles.length ? e.niveles.map((n) => NIVELES[n]).join(", ") : "No la especifican"}</Dato>
            <Dato nombre="Idioma">
              {e.idioma === "es" ? (e.pide_ingles ? "Aviso en español, y menciona inglés" : "Aviso en español, y no menciona inglés") : e.idioma === "en" ? "Aviso en inglés" : e.idioma === "pt" ? "Aviso en portugués" : "Revisa el aviso"}
            </Dato>
            <Dato nombre="Aceptan personas en"><Lugares e={e} /></Dato>
            <Dato nombre="Zona horaria">{e.husos ? zonas(e.husos) : "No piden ninguna en especial"}</Dato>
          </dl>

          <h2 className="mt-8 text-xl">El aviso</h2>
          {e.descripcion_html ? (
            <div className="aviso mt-3 max-w-[44rem]" lang={e.idioma === "otro" ? undefined : e.idioma} dangerouslySetInnerHTML={{ __html: e.descripcion_html }} />
          ) : (
            <p className="mt-3">El texto completo está en {fuente.nombre}.</p>
          )}

          <p className="mt-8 border-t border-linea pt-5 text-tinta-2">
            Oferta publicada en <a href={e.url_fuente} target="_blank" rel="noopener" className="enlace">{fuente.nombre}</a>.
            Nunca pagues por postularte ni por materiales, cursos o trámites para que te contraten.
          </p>
        </div>
      </div>

      {similares.length > 0 && (
        <section aria-labelledby="parecidas" className="mt-16">
          <h2 id="parecidas" className="text-2xl">{area ? `Más trabajos de ${area.frase}` : "Trabajos parecidos"}</h2>
          <div className="mt-4"><ListaEmpleos empleos={similares} /></div>
        </section>
      )}
    </>
  );
}

function Dato({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-tinta-2">{nombre}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

export default function Pagina(props: Props) {
  return (
    <Marco>
      <Suspense fallback={<CargandoTrabajos />}><Contenido {...props} /></Suspense>
    </Marco>
  );
}
