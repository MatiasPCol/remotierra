import type { NextRequest } from "next/server";
import { z } from "zod";
import { abrirLista, leerClave, listaActual } from "@/lib/lista";
import { error, permitir, vieneDeOtroSitio } from "@/lib/seguridad";

// POST: entrega la clave de la lista para armar el enlace privado que se abre en otro dispositivo.
export async function POST(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Petición no permitida.", 403);
  if (!(await listaActual())) return error("Todavía no tienes una lista.", 404);
  return Response.json({ clave: await leerClave() }, { headers: { "Cache-Control": "no-store" } });
}

// PUT: abre en este navegador la lista de un enlace privado.
export async function PUT(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Petición no permitida.", 403);
  if (!(await permitir(peticion, "abrir-lista", 20, 60))) return error("Demasiados intentos. Espera una hora.", 429);
  const cuerpo = z.object({ clave: z.string().max(60) }).safeParse(await peticion.json().catch(() => null));
  if (!cuerpo.success || !(await abrirLista(cuerpo.data.clave))) return error("Ese enlace no abre ninguna lista.", 404);
  return Response.json({ listo: true }, { headers: { "Cache-Control": "no-store" } });
}
