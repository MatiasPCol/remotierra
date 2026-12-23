import type { NextRequest } from "next/server";
import { FUENTES } from "@/lib/catalogo";
import { leerEmpleo } from "@/lib/consultas";
import { rutaEmpleo } from "@/lib/formato";
import { SOLO_ESTA_PAGINA, error, vieneDeOtroSitio } from "@/lib/seguridad";

// GET /api/empleos/123
export async function GET(peticion: NextRequest, { params }: RouteContext<"/api/empleos/[id]">) {
  if (vieneDeOtroSitio(peticion)) return error("Esta API es solo para Remotierra.", 403);
  const { id } = await params;
  const empleo = /^\d{1,12}$/.test(id) ? await leerEmpleo(Number(id)) : null;
  if (!empleo) return error("No existe ese empleo.", 404);
  return Response.json(
    { ...empleo, ruta: rutaEmpleo(empleo), fuente: FUENTES[empleo.fuente] },
    { headers: { ...SOLO_ESTA_PAGINA, "Cache-Control": "public, max-age=60, s-maxage=600" } },
  );
}
