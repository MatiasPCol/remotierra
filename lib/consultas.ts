import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { bd } from "./bd";
import { NIVELES, PAISES, TIPOS, paisDe, type Pais } from "./catalogo";
import { condicionesDe } from "./condiciones";
import type { Filtros } from "./filtros";
import { haceCuanto, rutaEmpleo, sueldoEnPais, sueldoPublicado, type DatosSueldo } from "./formato";

export const POR_PAGINA = 20;

type FilaEmpleo = DatosSueldo & {
  id: number;
  fuente: string;
  titulo: string;
  empresa: string;
  empresa_slug: string;
  logo_url: string | null;
  resumen: string;
  idioma: string;
  pide_ingles: boolean;
  tipo: string;
  niveles: string[];
  areas: string[];
  mundial: boolean;
  paises: string[];
  publicado_en: Date;
};

/** Lo que necesita una tarjeta de empleo, ya redactado. Es lo mismo que entrega /api/empleos. */
export type Tarjeta = {
  id: number;
  ruta: string;
  titulo: string;
  empresa: string;
  empresaRuta: string;
  logo: string | null;
  resumen: string;
  acepta: string;
  sueldo: string | null;
  /** Aproximado en la moneda del país, o una aclaración si el aviso no dice cada cuánto pagan. */
  sueldoLocal: string | null;
  detalles: string[];
  sinIngles: boolean;
  cuando: string;
};

export type Resultado = { total: number; pagina: number; paginas: number; empleos: Tarjeta[] };

const COLUMNAS = [
  "id", "fuente", "titulo", "empresa", "empresa_slug", "logo_url", "resumen", "idioma", "pide_ingles", "tipo", "niveles",
  "areas", "mundial", "paises", "sueldo_min", "sueldo_max", "sueldo_moneda", "sueldo_periodo", "usd_mes_min", "usd_mes_max",
  "publicado_en",
];

const CODIGOS = new Set(PAISES.map((p) => p.codigo));

export function aQuienAcepta(e: { mundial: boolean; paises: string[] }, pais?: Pais): string {
  if (e.mundial) return "Acepta personas de cualquier país";
  if (pais && e.paises.includes(pais.codigo)) {
    const mas = e.paises.length - 1;
    if (mas === 0) return `Solo acepta personas en ${pais.nombre}`;
    return `Acepta ${pais.nombre} y ${mas} ${mas === 1 ? "país" : "países"} más`;
  }
  const deAca = e.paises.filter((c) => CODIGOS.has(c));
  if (deAca.length === 1) return `Acepta ${PAISES.find((p) => p.codigo === deAca[0])!.nombre}`;
  return `Acepta ${deAca.length} países de Latinoamérica`;
}

function localDe(e: DatosSueldo, pais: Pais | undefined, porDolar: number | undefined): string | null {
  const texto = pais ? sueldoEnPais(e, pais, porDolar, true) : null;
  return texto ? `Cerca de ${texto}` : null;
}

function aTarjeta(e: FilaEmpleo, pais: Pais | undefined, porDolar: number | undefined, ahora: number): Tarjeta {
  return {
    id: e.id,
    ruta: rutaEmpleo(e),
    titulo: e.titulo,
    empresa: e.empresa,
    empresaRuta: `/empresa/${e.empresa_slug}`,
    logo: e.logo_url,
    resumen: e.resumen,
    acepta: aQuienAcepta(e, pais),
    sueldo: sueldoPublicado(e, pais?.local),
    sueldoLocal: e.sueldo_moneda && !e.sueldo_periodo ? "El aviso no dice cada cuánto" : localDe(e, pais, porDolar),
    detalles: [e.tipo === "otro" ? "" : TIPOS[e.tipo], ...e.niveles.map((n) => NIVELES[n])].filter(Boolean),
    sinIngles: e.idioma === "es" && !e.pide_ingles,
    cuando: haceCuanto(e.publicado_en.toISOString(), ahora),
  };
}

async function tasaDe(pais: Pais | undefined): Promise<number | undefined> {
  if (!pais) return undefined;
  if (pais.moneda === "USD") return 1;
  const [f] = await bd()`select por_dolar::float8 as v from tasas_cambio where moneda = ${pais.moneda}`;
  return f?.v;
}

/** Busca empleos en la base. Se guarda unos minutos porque muchas personas hacen la misma búsqueda. */
export async function buscarEmpleos(f: Filtros, pagina = 1): Promise<Resultado> {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const sql = bd();
  const pais = paisDe(f.pais);
  const { donde, texto } = condicionesDe(f);
  const orden =
    f.orden === "sueldo"
      ? sql`(coalesce(usd_mes_min, usd_mes_max) + coalesce(usd_mes_max, usd_mes_min)) desc nulls last, publicado_en desc, id desc`
      : texto
        ? sql`ts_rank(busqueda, to_tsquery('simple', ${texto})) desc, publicado_en desc, id desc`
        : sql`publicado_en desc, id desc`;
  const [filas, conteo, tasa] = await Promise.all([
    sql<FilaEmpleo[]>`
      select ${sql(COLUMNAS)} from empleos_vivos where ${donde}
      order by ${orden} limit ${POR_PAGINA} offset ${(pagina - 1) * POR_PAGINA}`,
    sql<{ total: number }[]>`select count(*)::int as total from empleos_vivos where ${donde}`,
    tasaDe(pais),
  ]);
  const ahora = Date.now();
  const total = conteo[0].total;
  return {
    total,
    pagina,
    paginas: Math.ceil(total / POR_PAGINA),
    empleos: filas.map((e) => aTarjeta(e, pais, tasa, ahora)),
  };
}

/** Lo más reciente para un país, con máximo dos ofertas por empresa para que haya variedad. */
export async function recientes(paisSlug: string, cuantos = 8): Promise<Tarjeta[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const sql = bd();
  const pais = paisDe(paisSlug)!;
  const [filas, tasa] = await Promise.all([
    sql<FilaEmpleo[]>`
      select ${sql(COLUMNAS)} from (
        select *, row_number() over (partition by empresa_slug order by publicado_en desc, id desc) as puesto
        from (
          select * from empleos_vivos where mundial or paises @> ${[pais.codigo]}
          order by publicado_en desc, id desc limit 200
        ) ultimos
      ) e where puesto <= 2 order by publicado_en desc, id desc limit ${cuantos}`,
    tasaDe(pais),
  ]);
  const ahora = Date.now();
  return filas.map((e) => aTarjeta(e, pais, tasa, ahora));
}

export type Detalle = FilaEmpleo & {
  descripcion_html: string;
  etiquetas: string[];
  regiones: string[];
  husos: number[] | null;
  url_postular: string;
  url_fuente: string;
  vence_en: Date | null;
  cerrado: boolean;
};

export async function leerEmpleo(id: number): Promise<Detalle | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const sql = bd();
  const [e] = await sql<Detalle[]>`
    select ${sql([...COLUMNAS, "descripcion_html", "etiquetas", "regiones", "url_postular", "url_fuente", "vence_en"])},
      husos::float8[] as husos,
      (cerrado_en is not null or coalesce(vence_en <= now(), false)) as cerrado
    from empleos where id = ${id}`;
  return e ? { ...e } : null;
}

export async function parecidos(id: number): Promise<Tarjeta[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const sql = bd();
  const filas = await sql<FilaEmpleo[]>`
    with este as (select areas, niveles, paises, mundial, empresa_slug from empleos where id = ${id})
    select ${sql(COLUMNAS)} from (
      select distinct on (v.empresa_slug) v.*, (v.niveles && este.niveles) as mismo_nivel
      from empleos_vivos v, este
      where v.id <> ${id} and v.areas && este.areas[1:1] and v.empresa_slug <> este.empresa_slug
        and (este.mundial or v.mundial or v.paises && este.paises)
        and v.publicado_en > now() - interval '30 days'
      order by v.empresa_slug, v.publicado_en desc
    ) x order by mismo_nivel desc, publicado_en desc limit 4`;
  const ahora = Date.now();
  return filas.map((e) => aTarjeta(e, undefined, undefined, ahora));
}

export type FilaResumen = {
  pais: string;
  area: string;
  total: number;
  nuevos: number;
  sin_ingles: number;
  con_sueldo: number;
  usd_p25: number | null;
  usd_p50: number | null;
  usd_p75: number | null;
};

/** Cuántos empleos hay y cuánto pagan, por país y por área. */
export async function leerResumen(): Promise<FilaResumen[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const filas = await bd()<FilaResumen[]>`
    select pais, area, total, nuevos, sin_ingles, con_sueldo, usd_p25, usd_p50, usd_p75 from resumen order by pais, total desc`;
  return filas.map((f) => ({ ...f }));
}

/** Tabla de cambio del dólar para los 19 países. */
export async function leerTasas(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("hours");
  const monedas = [...new Set(PAISES.map((p) => p.moneda))];
  const filas = await bd()<{ moneda: string; v: number }[]>`
    select moneda, por_dolar::float8 as v from tasas_cambio where moneda = any(${monedas})`;
  return Object.fromEntries(filas.map((f) => [f.moneda, f.v]));
}

export async function leerEmpresa(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const sql = bd();
  const filas = await sql<FilaEmpleo[]>`
    select ${sql(COLUMNAS)} from empleos_vivos where empresa_slug = ${slug} order by publicado_en desc, id desc limit 60`;
  if (!filas.length) return null;
  const ahora = Date.now();
  return {
    nombre: filas[0].empresa,
    logo: filas.find((f) => f.logo_url)?.logo_url ?? null,
    empleos: filas.map((e) => aTarjeta(e, undefined, undefined, ahora)),
  };
}

/** Empresas con varias ofertas abiertas: son las que vale la pena mostrarle a Google. */
export async function empresasConVarias(minimo = 3): Promise<{ slug: string; cuantos: number }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const filas = await bd()<{ slug: string; cuantos: number }[]>`
    select empresa_slug as slug, count(*)::int as cuantos from empleos_vivos
    group by 1 having count(*) >= ${minimo} order by 2 desc, 1 limit 1000`;
  return filas.map((f) => ({ ...f }));
}

export async function estadoDatos() {
  "use cache";
  cacheLife("hours");
  cacheTag("empleos");
  const [f] = await bd()<{ empleos: number; empresas: number; actualizado: Date | null }[]>`
    select (select count(*)::int from empleos_vivos) as empleos,
      (select count(distinct empresa_slug)::int from empleos_vivos) as empresas,
      (select max(fin) from importaciones where error is null and tarea in ('novedades', 'recorrido', 'jobicy')) as actualizado`;
  return { empleos: f.empleos, empresas: f.empresas, actualizado: f.actualizado?.toISOString() ?? null };
}
