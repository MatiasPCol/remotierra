import { connection } from "next/server";
import { bd } from "@/lib/bd";

// GET /api/estado: dice si la API está hablando con su base de datos y qué tan frescos están los empleos.
export async function GET() {
  await connection();
  const inicio = performance.now();
  try {
    const [f] = await bd()`
      select (select count(*)::int from empleos_vivos) as empleos,
        (select max(fin) from importaciones where error is null and tarea in ('novedades', 'recorrido', 'jobicy')) as actualizado`;
    const minutos = f.actualizado ? Math.round((Date.now() - f.actualizado.getTime()) / 60_000) : null;
    const bien = f.empleos > 0 && minutos !== null && minutos < 180;
    return Response.json(
      { bien, empleos: f.empleos, minutosDesdeActualizacion: minutos, respuestaMs: Math.round(performance.now() - inicio) },
      { status: bien ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("La base de datos no respondió", e);
    return Response.json({ bien: false, error: "La base de datos no respondió." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
