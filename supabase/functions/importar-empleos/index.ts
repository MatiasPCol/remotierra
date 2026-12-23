// Importador de empleos de Remotierra.
// Lo llama la propia base de datos con pg_cron (ver supabase/migrations). Cada llamada hace una tarea corta
// y deja su resultado en la tabla "importaciones".

import postgres from "npm:postgres@3.4.7";
import { aSlug, desdeHimalayas, desdeJobicy, type Fila, type Tasas, VERSION_REGLAS } from "./normalizar.ts";
import { desconocidos } from "./paises.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 10 });

const HIMALAYAS = "https://himalayas.app/jobs/api";
const JOBICY = "https://jobicy.com/api/jobs";
const ENCABEZADOS = { "User-Agent": "Remotierra/1.0", Accept: "application/json" };

type Conteo = { peticiones: number; recibidos: number; nuevos: number; actualizados: number; cerrados: number; detalle: string };

class LimiteAlcanzado extends Error {}

async function pedir(url: string, c: Conteo, aceptar: number[] = []): Promise<Response> {
  const headers: Record<string, string> = { ...ENCABEZADOS };
  const clave = Deno.env.get("HIMALAYAS_API_KEY");
  if (clave && url.startsWith(HIMALAYAS)) headers.Authorization = `Bearer ${clave}`;
  for (let intento = 1; ; intento++) {
    c.peticiones++;
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
      if (r.ok || aceptar.includes(r.status)) return r;
      await r.body?.cancel();
      if (r.status === 429) throw new LimiteAlcanzado(`La fuente pidio esperar ${r.headers.get("retry-after") ?? "?"} s`);
      if (r.status < 500 || intento === 3) throw new Error(`HTTP ${r.status} en ${url}`);
    } catch (e) {
      if (e instanceof LimiteAlcanzado || intento === 3) throw e;
    }
    await new Promise((listo) => setTimeout(listo, 800 * intento));
  }
}

/** Corre una funcion sobre cada elemento, con pocos a la vez para no cargar a la fuente. */
async function porTandas<T, R>(items: T[], aLaVez: number, hacer: (item: T) => Promise<R>): Promise<R[]> {
  const salida: R[] = new Array(items.length);
  let siguiente = 0;
  await Promise.all(Array.from({ length: Math.min(aLaVez, items.length) }, async () => {
    while (siguiente < items.length) {
      const i = siguiente++;
      salida[i] = await hacer(items[i]);
    }
  }));
  return salida;
}

async function leerTasas(): Promise<Tasas> {
  const filas = await sql`select moneda, por_dolar::float8 as valor from tasas_cambio`;
  return Object.fromEntries(filas.map((f) => [f.moneda, f.valor]));
}

/** Una oferta como llego, sin procesar. Procesarla cuesta, y casi siempre es igual a la que ya esta en la base. */
type Cruda = { id: string; publicada: string; convertir: () => Fila | null };

async function guardar(fuente: Fila["fuente"], crudas: Cruda[], c: Conteo) {
  const porId = new Map(crudas.map((o) => [o.id, o]));
  if (!porId.size) return;

  // Las que no cambiaron solo se marcan como vistas.
  const guardadas = await sql`
    select fuente_id, publicado_en from empleos
    where fuente = ${fuente} and fuente_id = any(${[...porId.keys()]}) and cerrado_en is null and version_reglas = ${VERSION_REGLAS}`;
  const iguales = guardadas
    .filter((g) => porId.get(g.fuente_id)!.publicada === new Date(g.publicado_en).toISOString())
    .map((g) => g.fuente_id as string);
  if (iguales.length) {
    await sql`
      update empleos set visto_en = now()
      where fuente = ${fuente} and fuente_id = any(${iguales}) and visto_en < now() - interval '3 hours'`;
    for (const id of iguales) porId.delete(id);
  }

  const cambiadas: Fila[] = [], rechazadas: string[] = [];
  for (const o of porId.values()) {
    const fila = o.convertir();
    if (fila) cambiadas.push(fila);
    else rechazadas.push(o.id);
  }
  if (rechazadas.length) {
    const quitadas = await sql`
      update empleos set cerrado_en = now()
      where fuente = ${fuente} and fuente_id = any(${rechazadas}) and cerrado_en is null`;
    c.cerrados += quitadas.count;
  }
  if (!cambiadas.length) return;
  const [r] = await sql`
    with datos as (
      select * from jsonb_to_recordset(${sql.json(cambiadas)}::jsonb) as x(
        fuente text, fuente_id text, titulo text, empresa text, empresa_slug text, logo_url text, resumen text,
        descripcion_html text, idioma text, pide_ingles boolean, tipo text, niveles text[], areas text[], etiquetas text[],
        mundial boolean, paises text[], regiones text[], husos numeric[], sueldo_min numeric, sueldo_max numeric,
        sueldo_moneda text, sueldo_periodo text, usd_mes_min numeric, usd_mes_max numeric, url_postular text,
        url_fuente text, publicado_en timestamptz, vence_en timestamptz)
    ), guardados as (
      insert into empleos (
        fuente, fuente_id, titulo, empresa, empresa_slug, logo_url, resumen, descripcion_html, idioma, pide_ingles, tipo,
        niveles, areas, etiquetas, mundial, paises, regiones, husos, sueldo_min, sueldo_max, sueldo_moneda, sueldo_periodo,
        usd_mes_min, usd_mes_max, url_postular, url_fuente, publicado_en, vence_en, version_reglas)
      select
        fuente, fuente_id, titulo, empresa, empresa_slug, logo_url, resumen, descripcion_html, idioma, pide_ingles, tipo,
        niveles, areas, etiquetas, mundial, paises, regiones, husos, sueldo_min, sueldo_max, sueldo_moneda, sueldo_periodo,
        usd_mes_min, usd_mes_max, url_postular, url_fuente, publicado_en, vence_en, ${VERSION_REGLAS}::int
      from datos where vence_en is null or vence_en > now()
      on conflict (fuente, fuente_id) do update set
        titulo = excluded.titulo, empresa = excluded.empresa, empresa_slug = excluded.empresa_slug,
        logo_url = excluded.logo_url, resumen = excluded.resumen, descripcion_html = excluded.descripcion_html,
        idioma = excluded.idioma, pide_ingles = excluded.pide_ingles, tipo = excluded.tipo, niveles = excluded.niveles,
        areas = excluded.areas, etiquetas = excluded.etiquetas, mundial = excluded.mundial, paises = excluded.paises,
        regiones = excluded.regiones, husos = excluded.husos, sueldo_min = excluded.sueldo_min,
        sueldo_max = excluded.sueldo_max, sueldo_moneda = excluded.sueldo_moneda, sueldo_periodo = excluded.sueldo_periodo,
        usd_mes_min = excluded.usd_mes_min, usd_mes_max = excluded.usd_mes_max, url_postular = excluded.url_postular,
        url_fuente = excluded.url_fuente, publicado_en = excluded.publicado_en, vence_en = excluded.vence_en,
        version_reglas = excluded.version_reglas,
        visto_en = now(), cerrado_en = null
      returning (xmax = 0) as nuevo
    )
    select count(*) filter (where nuevo)::int as nuevos, count(*) filter (where not nuevo)::int as actualizados from guardados`;
  c.nuevos += r.nuevos;
  c.actualizados += r.actualizados;
}

// Tareas ----------------------------------------------------------------------

function urlHimalayas(consulta: string, pagina: number) {
  const filtro = consulta === "MUNDIAL" ? "worldwide=true" : `country=${consulta}&exclude_worldwide=true`;
  return `${HIMALAYAS}/search?${filtro}&ai_training=hide&sort=recent&page=${pagina}`;
}

async function traerPagina(consulta: string, pagina: number, tasas: Tasas, c: Conteo) {
  const { jobs = [] } = await (await pedir(urlHimalayas(consulta, pagina), c)).json();
  c.recibidos += jobs.length;
  const crudas: Cruda[] = jobs
    .filter((j: { guid?: string; pubDate?: number }) => j.guid && j.pubDate)
    .map((j: { guid: string; pubDate: number }) => ({
      id: j.guid,
      publicada: new Date(j.pubDate * 1000).toISOString(),
      convertir: () => desdeHimalayas(j, tasas),
    }));
  return { vacia: jobs.length === 0, crudas };
}

/** Mira la primera pagina de cada pais para encontrar lo recien publicado. */
async function novedades(c: Conteo) {
  const tasas = await leerTasas();
  const consultas = await sql`select consulta from recorridos`;
  const paginas = await porTandas(consultas.map((f) => f.consulta as string), 4, (q) => traerPagina(q, 1, tasas, c));
  await guardar("himalayas", paginas.flatMap((p) => p.crudas), c);
}

/** Recorre todas las paginas de todos los paises, por partes, y recuerda en donde quedo. */
async function recorrido(c: Conteo, maximo: number) {
  const tasas = await leerTasas();
  let quedan = maximo;
  while (quedan > 0) {
    const [turno] = await sql`
      update recorridos set ocupado_hasta = now() + interval '2 minutes'
      where consulta = (
        select consulta from recorridos
        where ocupado_hasta < now() and (pagina > 1 or terminado_en is null or terminado_en < now() - interval '20 hours')
        order by (pagina > 1) desc, terminado_en nulls first,
          array_position(array['CO', 'MX', 'AR', 'MUNDIAL', 'PE', 'CL'], consulta) nulls last, consulta
        limit 1 for update skip locked)
      returning consulta, pagina`;
    if (!turno) break;
    const cuantas = Math.min(quedan, 20);
    quedan -= cuantas;
    try {
      const numeros = Array.from({ length: cuantas }, (_, i) => turno.pagina + i);
      const paginas = await porTandas(numeros, 4, (n) => traerPagina(turno.consulta, n, tasas, c));
      await guardar("himalayas", paginas.flatMap((p) => p.crudas), c);
      const termino = paginas.some((p) => p.vacia);
      c.detalle += `${turno.consulta} ${turno.pagina}-${turno.pagina + cuantas - 1}${termino ? " fin" : ""}; `;
      await sql`
        update recorridos set
          pagina = ${termino ? 1 : turno.pagina + cuantas},
          vueltas = vueltas + ${termino ? 1 : 0},
          terminado_en = case when ${termino} then now() else terminado_en end,
          ocupado_hasta = '-infinity'
        where consulta = ${turno.consulta}`;
    } catch (e) {
      await sql`update recorridos set ocupado_hasta = '-infinity' where consulta = ${turno.consulta}`;
      throw e;
    }
  }
}

/** Trae lo de los ultimos 7 dias de Jobicy y revisa cuales de las guardadas ya cerraron. */
async function jobicy(c: Conteo) {
  const tasas = await leerTasas();
  const filas: Fila[] = [];
  let cursor: string | null = null;
  for (let pagina = 0; pagina < 10; pagina++) {
    const extra: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
    // deno-lint-ignore no-explicit-any
    const d: any = await (await pedir(`${JOBICY}?count=100&geo=anywhere,latam,argentina,costa-rica,mexico${extra}`, c)).json();
    c.recibidos += d.jobs?.length ?? 0;
    for (const j of d.jobs ?? []) {
      const f = desdeJobicy(j, tasas);
      if (f) filas.push(f);
    }
    cursor = d.nextCursor;
    if (!cursor) break;
  }

  // La misma oferta puede estar en las dos fuentes: si ya esta la de Himalayas, no se repite.
  const llave = (empresa: string, titulo: string) => `${empresa}|${aSlug(titulo)}`;
  const previas = await sql`
    select empresa_slug, titulo from empleos
    where fuente = 'himalayas' and cerrado_en is null and empresa_slug = any(${filas.map((f) => f.empresa_slug)})`;
  const repetidas = new Set(previas.map((p) => llave(p.empresa_slug, p.titulo)));
  const propias = filas.filter((f) => !repetidas.has(llave(f.empresa_slug, f.titulo)));
  await guardar("jobicy", propias.map((f) => ({ id: f.fuente_id, publicada: f.publicado_en, convertir: () => f })), c);

  const pendientes = await sql`
    select fuente_id from empleos
    where fuente = 'jobicy' and cerrado_en is null and visto_en < now() - interval '20 hours'
    order by visto_en limit 500`;
  for (let i = 0; i < pendientes.length; i += 100) {
    const ids = pendientes.slice(i, i + 100).map((p) => p.fuente_id as string);
    const { jobs = [] } = await (await pedir(`${JOBICY}/status?ids=${ids.join(",")}`, c)).json();
    const con = (estado: string) => jobs.filter((j: { status: string }) => j.status === estado).map((j: { id: number }) => String(j.id));
    await sql`update empleos set visto_en = now() where fuente = 'jobicy' and fuente_id = any(${con("active")})`;
    const cerradas = await sql`
      update empleos set cerrado_en = now()
      where fuente = 'jobicy' and cerrado_en is null and (
        fuente_id = any(${con("closed")})
        or (fuente_id = any(${con("unknown")}) and visto_en < now() - interval '5 days'))`;
    c.cerrados += cerradas.count;
  }
}

/** Las que dejaron de salir en el recorrido se consultan una por una: si ya cerraron, se quitan. */
async function verificar(c: Conteo, maximo: number) {
  const dudosas = await sql`
    select id, fuente_id from empleos
    where fuente = 'himalayas' and cerrado_en is null and visto_en < now() - interval '4 days'
    order by visto_en limit ${maximo}`;
  const cerradas: number[] = [], abiertas: number[] = [];
  await porTandas([...dudosas], 3, async (d) => {
    const ruta = new URL(d.fuente_id).pathname;
    const r = await pedir(`${HIMALAYAS}${ruta}`, c, [404, 410]);
    await r.body?.cancel();
    (r.ok ? abiertas : cerradas).push(d.id);
  });
  if (abiertas.length) await sql`update empleos set visto_en = now() where id = any(${abiertas}::bigint[])`;
  if (cerradas.length) await sql`update empleos set cerrado_en = now() where id = any(${cerradas}::bigint[])`;
  c.recibidos += dudosas.length;
  c.cerrados += cerradas.length;
}

/** Cambio del dolar a las demas monedas. Fuente: exchangerate-api.com */
async function tasas(c: Conteo) {
  const d = await (await pedir("https://open.er-api.com/v6/latest/USD", c)).json();
  const filas = Object.entries(d.rates ?? {})
    .filter(([m, v]) => /^[A-Z]{3}$/.test(m) && typeof v === "number" && v > 0)
    .map(([moneda, por_dolar]) => ({ moneda, por_dolar }));
  if (filas.length < 100) throw new Error("La fuente de tasas respondio incompleta");
  await sql`
    insert into tasas_cambio (moneda, por_dolar, actualizado_en)
    select moneda, por_dolar, now() from jsonb_to_recordset(${sql.json(filas as never)}::jsonb) as x(moneda text, por_dolar numeric)
    on conflict (moneda) do update set por_dolar = excluded.por_dolar, actualizado_en = now()`;
  c.recibidos += filas.length;
}

const TAREAS: Record<string, (c: Conteo, maximo: number) => Promise<void>> = {
  novedades, recorrido, jobicy, verificar, tasas,
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Metodo no permitido", { status: 405 });
  const clave = req.headers.get("x-clave-importador") ?? "";
  const [{ valida }] = await sql`
    select exists (
      select 1 from vault.decrypted_secrets where name = 'clave_importador' and decrypted_secret = ${clave}
    ) as valida`;
  if (!valida) return new Response("No autorizado", { status: 401 });

  const { tarea = "", maximo = 40 } = await req.json().catch(() => ({}));
  const hacer = Object.hasOwn(TAREAS, tarea) ? TAREAS[tarea] : null;
  if (!hacer) return Response.json({ error: "Tarea desconocida", tareas: Object.keys(TAREAS) }, { status: 400 });

  const c: Conteo = { peticiones: 0, recibidos: 0, nuevos: 0, actualizados: 0, cerrados: 0, detalle: "" };
  const [{ id }] = await sql`insert into importaciones (tarea) values (${tarea}) returning id`;
  let error: string | null = null;
  try {
    await hacer(c, Math.min(Math.max(Number(maximo) || 40, 1), 100));
  } catch (e) {
    error = String(e instanceof Error ? e.message : e).slice(0, 500);
  }
  if (desconocidos.size) c.detalle += `Lugares sin reconocer: ${[...desconocidos].slice(0, 10).join(", ")}`;
  await sql`
    update importaciones set fin = now(), peticiones = ${c.peticiones}, recibidos = ${c.recibidos}, nuevos = ${c.nuevos},
      actualizados = ${c.actualizados}, cerrados = ${c.cerrados}, detalle = ${c.detalle || null}, error = ${error}
    where id = ${id}`;
  return Response.json({ tarea, ...c, error }, { status: error ? 502 : 200 });
});
