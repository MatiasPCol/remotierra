import type { NextRequest } from "next/server";
import { z } from "zod";
import { bd } from "@/lib/bd";
import { ESTADOS } from "@/lib/catalogo";
import { borrarLista, crearLista, leerAlertas, leerGuardados, listaActual } from "@/lib/lista";
import { error, permitir, vieneDeOtroSitio } from "@/lib/seguridad";

const MAXIMO_GUARDADOS = 300;
const sinGuardar = { headers: { "Cache-Control": "no-store" } };

const cuerpoGuardar = z.object({
  empleo: z.number().int().positive(),
  estado: z.enum(Object.keys(ESTADOS) as [keyof typeof ESTADOS]).optional(),
  nota: z.string().trim().max(1000).optional(),
});
const cuerpoBorrar = z.union([z.object({ empleo: z.number().int().positive() }), z.object({ todo: z.literal(true) })]);

const leerCuerpo = (peticion: Request) => peticion.json().catch(() => null);

// GET: lo que la persona tiene guardado.
export async function GET() {
  const lista = await listaActual();
  if (!lista) return Response.json({ empleos: [], alertas: [] }, sinGuardar);
  const [empleos, alertas] = await Promise.all([leerGuardados(lista), leerAlertas(lista)]);
  return Response.json({ empleos, alertas }, sinGuardar);
}

// PUT: guarda un empleo, o cambia su estado o su nota. La primera vez crea la lista.
export async function PUT(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Petición no permitida.", 403);
  const cuerpo = cuerpoGuardar.safeParse(await leerCuerpo(peticion));
  if (!cuerpo.success) return error("Faltan datos o no son válidos.", 400);
  if (!(await permitir(peticion, "guardar", 120, 10))) return error("Vas muy rápido. Espera unos minutos.", 429);

  const sql = bd();
  const { empleo, estado, nota } = cuerpo.data;
  const [existe] = await sql`select 1 from empleos where id = ${empleo}`;
  if (!existe) return error("Ese empleo ya no existe.", 404);

  let lista = await listaActual();
  if (!lista) {
    if (!(await permitir(peticion, "crear-lista", 20, 1440))) return error("Demasiadas listas nuevas hoy.", 429);
    lista = await crearLista();
  }
  const [{ n }] = await sql`select count(*)::int as n from postulaciones where lista_id = ${lista} and empleo_id <> ${empleo}`;
  if (n >= MAXIMO_GUARDADOS) return error(`Tu lista llegó al máximo de ${MAXIMO_GUARDADOS} empleos. Borra algunos.`, 409);

  const [guardado] = await sql`
    insert into postulaciones (lista_id, empleo_id, estado, nota)
    values (${lista}, ${empleo}, ${estado ?? "guardado"}, ${nota ?? ""})
    on conflict (lista_id, empleo_id) do update set
      estado = coalesce(${estado ?? null}, postulaciones.estado),
      nota = coalesce(${nota ?? null}, postulaciones.nota),
      actualizado_en = now()
    returning empleo_id as empleo, estado, nota`;
  return Response.json({ ...guardado }, sinGuardar);
}

// DELETE: quita un empleo, o borra la lista completa.
export async function DELETE(peticion: NextRequest) {
  if (vieneDeOtroSitio(peticion)) return error("Petición no permitida.", 403);
  const cuerpo = cuerpoBorrar.safeParse(await leerCuerpo(peticion));
  if (!cuerpo.success) return error("Faltan datos o no son válidos.", 400);
  const lista = await listaActual();
  if (!lista) return Response.json({ listo: true }, sinGuardar);
  if ("todo" in cuerpo.data) await borrarLista(lista);
  else await bd()`delete from postulaciones where lista_id = ${lista} and empleo_id = ${cuerpo.data.empleo}`;
  return Response.json({ listo: true }, sinGuardar);
}
