import type { NextRequest } from "next/server";
import { z } from "zod";
import { bd } from "@/lib/bd";
import { esquemaFiltros } from "@/lib/esquema-filtros";
import { aParametros } from "@/lib/filtros";
import { crearLista, listaActual } from "@/lib/lista";
import { error, permitir, vieneDeOtroSitio } from "@/lib/seguridad";

const MAXIMO_ALERTAS = 20;
const sinGuardar = { headers: { "Cache-Control": "no-store" } };
const conId = z.object({ id: z.number().int().positive() });
const leerCuerpo = (peticion: Request) => peticion.json().catch(() => null);

// POST: guarda una búsqueda para saber después qué llegó de nuevo.
export async function POST(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Petición no permitida.", 403);
  const cuerpo = z.object({ filtros: esquemaFiltros }).safeParse(await leerCuerpo(peticion));
  if (!cuerpo.success) return error("Esa búsqueda no se puede guardar.", 400);
  if (!(await permitir(peticion, "alertas", 40, 10))) return error("Vas muy rápido. Espera unos minutos.", 429);

  const filtros = { ...cuerpo.data.filtros, orden: undefined };
  const firma = aParametros(filtros).toString();
  if (!firma) return error("Escoge al menos un filtro.", 400);

  let lista = await listaActual();
  if (!lista) {
    if (!(await permitir(peticion, "crear-lista", 20, 1440))) return error("Demasiadas listas nuevas hoy.", 429);
    lista = await crearLista();
  }
  const sql = bd();
  const [{ n }] = await sql`select count(*)::int as n from alertas where lista_id = ${lista} and firma <> ${firma}`;
  if (n >= MAXIMO_ALERTAS) return error(`Puedes guardar hasta ${MAXIMO_ALERTAS} búsquedas. Borra alguna.`, 409);
  const [a] = await sql`
    insert into alertas (lista_id, firma, filtros) values (${lista}, ${firma}, ${sql.json(JSON.parse(JSON.stringify(filtros)))})
    on conflict (lista_id, firma) do update set revisado_en = now() returning id`;
  return Response.json({ id: a.id }, sinGuardar);
}

// PATCH: marca una búsqueda como vista.
export async function PATCH(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Petición no permitida.", 403);
  const cuerpo = conId.safeParse(await leerCuerpo(peticion));
  if (!cuerpo.success) return error("Falta la búsqueda.", 400);
  const lista = await listaActual();
  if (lista) await bd()`update alertas set revisado_en = now() where id = ${cuerpo.data.id} and lista_id = ${lista}`;
  return Response.json({ listo: true }, sinGuardar);
}

export async function DELETE(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Petición no permitida.", 403);
  const cuerpo = conId.safeParse(await leerCuerpo(peticion));
  if (!cuerpo.success) return error("Falta la búsqueda.", 400);
  const lista = await listaActual();
  if (lista) await bd()`delete from alertas where id = ${cuerpo.data.id} and lista_id = ${lista}`;
  return Response.json({ listo: true }, sinGuardar);
}
