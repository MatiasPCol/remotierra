import { AREAS, NIVELES, PAISES, SUELDOS, TIPOS, areaDe, paisDe } from "./catalogo";

/** Lo que se puede filtrar. Los nombres son los mismos que van en la dirección: ?area=diseno&sin_ingles=1 */
export type Filtros = {
  pais?: string;
  area?: string;
  q?: string;
  nivel?: string;
  tipo?: string;
  /** Sueldo mínimo en dólares al mes. */
  sueldo?: number;
  sin_ingles?: "1";
  orden?: "recientes" | "sueldo";
};

const CAMPOS: (keyof Filtros)[] = ["pais", "area", "q", "nivel", "tipo", "sueldo", "sin_ingles", "orden"];

/** Lee los filtros de una dirección web y deja por fuera los que no sirvan. */
export function leerFiltros(p: URLSearchParams): Filtros {
  const uno = (campo: string, validos: string[]) => {
    const valor = p.get(campo);
    return valor && validos.includes(valor) ? valor : undefined;
  };
  const sueldo = Number(p.get("sueldo"));
  const filtros: Filtros = {
    pais: uno("pais", PAISES.map((x) => x.slug)),
    area: uno("area", AREAS.map((x) => x.slug)),
    q: p.get("q")?.trim().slice(0, 100) || undefined,
    nivel: uno("nivel", Object.keys(NIVELES)),
    tipo: uno("tipo", Object.keys(TIPOS)),
    sueldo: Number.isInteger(sueldo) && sueldo >= 100 && sueldo <= 50000 ? sueldo : undefined,
    sin_ingles: p.get("sin_ingles") === "1" ? "1" : undefined,
    orden: p.get("orden") === "sueldo" ? "sueldo" : undefined,
  };
  return Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== undefined));
}

/** Siempre en el mismo orden, para que dos búsquedas iguales den el mismo texto. */
export function aParametros(f: Filtros): URLSearchParams {
  const p = new URLSearchParams();
  for (const campo of CAMPOS) {
    const valor = f[campo];
    if (valor === undefined || valor === "" || (campo === "orden" && valor === "recientes")) continue;
    p.set(campo, String(valor));
  }
  return p;
}

/** Dirección de la página que muestra esa búsqueda. */
export function rutaDe(f: Filtros): string {
  const { pais, area, ...resto } = f;
  const camino = pais ? `/trabajos-remotos/${pais}${area ? `/${area}` : ""}` : "/trabajos-remotos";
  const parametros = aParametros(pais ? resto : { area, ...resto }).toString();
  return parametros ? `${camino}?${parametros}` : camino;
}

/** "Diseño en Colombia, sin inglés, desde US$2.000 al mes" */
export function describir(f: Filtros): string {
  const pais = paisDe(f.pais);
  const partes = [
    [areaDe(f.area)?.nombre ?? "Todas las áreas", pais ? `en ${pais.nombre}` : ""].filter(Boolean).join(" "),
    f.q && `“${f.q}”`,
    f.sin_ingles && "sin mencionar inglés",
    f.nivel && NIVELES[f.nivel]?.toLowerCase(),
    f.tipo && TIPOS[f.tipo]?.toLowerCase(),
    f.sueldo && `desde US$${f.sueldo.toLocaleString("es-CO")} al mes`,
  ];
  return partes.filter(Boolean).join(", ");
}

export { SUELDOS };
