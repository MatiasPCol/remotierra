import type { NextRequest } from "next/server";
import { buscarEmpleos } from "@/lib/consultas";
import { MAXIMO_PAGINA, esquemaFiltros } from "@/lib/esquema-filtros";
import { SOLO_ESTA_PAGINA, error, vieneDeOtroSitio } from "@/lib/seguridad";

// GET /api/empleos?pais=colombia&area=diseno&q=ux&nivel=junior&tipo=contrato&sueldo=2000&sin_ingles=1&orden=sueldo&pagina=2
export async function GET(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Esta API es solo para Remotierra.", 403);
  const { pagina: paginaTexto = "1", ...resto } = Object.fromEntries(
    [...peticion.nextUrl.searchParams].filter(([, valor]) => valor !== ""),
  );
  const pagina = Number(paginaTexto);
  if (!Number.isInteger(pagina) || pagina < 1 || pagina > MAXIMO_PAGINA) {
    return error(`La página debe ser un número de 1 a ${MAXIMO_PAGINA}.`, 400);
  }
  const filtros = esquemaFiltros.safeParse(resto);
  if (!filtros.success) {
    return error(`Filtro no válido: ${[...new Set(filtros.error.issues.flatMap((i) => (i.code === "unrecognized_keys" ? i.keys : [i.path.join(".")])))].join(", ")}`, 400);
  }
  const resultado = await buscarEmpleos(filtros.data, pagina);
  return Response.json(resultado, {
    headers: { ...SOLO_ESTA_PAGINA, "Cache-Control": "public, max-age=60, s-maxage=600, stale-while-revalidate=3600" },
  });
}
