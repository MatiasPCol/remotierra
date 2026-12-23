import "server-only";
import { z } from "zod";
import { AREAS, NIVELES, PAISES, TIPOS } from "./catalogo";
import type { Filtros } from "./filtros";

export const MAXIMO_PAGINA = 100;

const de = (valores: string[]) => z.enum(valores as [string, ...string[]]).optional();

/** La versión estricta para la API: un filtro mal escrito responde con error en vez de ignorarse. */
export const esquemaFiltros: z.ZodType<Filtros, unknown> = z.strictObject({
  pais: de(PAISES.map((p) => p.slug)),
  area: de(AREAS.map((a) => a.slug)),
  q: z.string().trim().max(100).transform((q) => q || undefined).optional(),
  nivel: de(Object.keys(NIVELES)),
  tipo: de(Object.keys(TIPOS)),
  sueldo: z.coerce.number().int().min(100).max(50000).optional(),
  sin_ingles: z.enum(["1"]).optional(),
  orden: z.enum(["recientes", "sueldo"]).optional(),
});
