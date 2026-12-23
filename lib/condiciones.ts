import "server-only";
import { bd } from "./bd";
import { aTsquery } from "./busqueda";
import { paisDe } from "./catalogo";
import type { Filtros } from "./filtros";

/** Pasa los filtros a condiciones de SQL. Todos los valores viajan como parámetros, nunca pegados al texto. */
export function condicionesDe(f: Filtros) {
  const sql = bd();
  const pais = paisDe(f.pais);
  const texto = f.q ? aTsquery(f.q) : null;
  return {
    texto,
    donde: sql`
      true
      ${pais ? sql`and (mundial or paises @> ${[pais.codigo]})` : sql``}
      ${f.area ? sql`and areas @> ${[f.area]}` : sql``}
      ${f.nivel ? sql`and niveles @> ${[f.nivel]}` : sql``}
      ${f.tipo ? sql`and tipo = ${f.tipo}` : sql``}
      ${f.sueldo ? sql`and coalesce(usd_mes_max, usd_mes_min) >= ${f.sueldo}` : sql``}
      ${f.sin_ingles ? sql`and idioma = 'es' and not pide_ingles` : sql``}
      ${texto ? sql`and busqueda @@ to_tsquery('simple', ${texto})` : sql``}`,
  };
}
