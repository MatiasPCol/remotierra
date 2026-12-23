import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { bd } from "./bd";
import type { Estado } from "./catalogo";
import { aQuienAcepta } from "./consultas";
import { condicionesDe } from "./condiciones";
import { describir, rutaDe, type Filtros } from "./filtros";
import { haceCuanto, rutaEmpleo, sueldoPublicado } from "./formato";

// La lista de cada persona. No hay cuentas ni correos: su clave vive en una cookie de su navegador
// y en la base solo queda la huella, así que nadie puede abrir una lista mirando la base.

const COOKIE = "rt_lista";
const FORMATO = /^[A-Za-z0-9_-]{43}$/;
const huella = (clave: string) => createHash("sha256").update(clave).digest("hex");

export async function leerClave(): Promise<string | null> {
  const valor = (await cookies()).get(COOKIE)?.value ?? "";
  return FORMATO.test(valor) ? valor : null;
}

async function guardarCookie(clave: string) {
  (await cookies()).set(COOKIE, clave, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

/** Busca la lista de quien hace la petición. Devuelve null si todavía no tiene. */
export async function listaActual(): Promise<string | null> {
  const clave = await leerClave();
  if (!clave) return null;
  const sql = bd();
  const [l] = await sql<{ id: string; vieja: boolean }[]>`
    select id, usado_en < now() - interval '1 day' as vieja from listas where clave_hash = ${huella(clave)}`;
  if (!l) return null;
  if (l.vieja) {
    await sql`update listas set usado_en = now() where id = ${l.id}`;
    await guardarCookie(clave);
  }
  return l.id;
}

export async function crearLista(): Promise<string> {
  const clave = randomBytes(32).toString("base64url");
  const [l] = await bd()<{ id: string }[]>`insert into listas (clave_hash) values (${huella(clave)}) returning id`;
  await guardarCookie(clave);
  return l.id;
}

/** Abre en este navegador una lista que se creó en otro. */
export async function abrirLista(clave: string): Promise<boolean> {
  if (!FORMATO.test(clave)) return false;
  const [l] = await bd()`select id from listas where clave_hash = ${huella(clave)}`;
  if (!l) return false;
  await guardarCookie(clave);
  return true;
}

export async function borrarLista(id: string) {
  await bd()`delete from listas where id = ${id}`;
  (await cookies()).delete(COOKIE);
}

export type Guardado = {
  id: number;
  ruta: string;
  titulo: string;
  empresa: string;
  logo: string | null;
  acepta: string;
  sueldo: string | null;
  cerrado: boolean;
  postular: string;
  estado: Estado;
  nota: string;
  cuando: string;
};

export type Alerta = { id: number; nombre: string; ruta: string; nuevos: number };

export async function leerGuardados(lista: string): Promise<Guardado[]> {
  const filas = await bd()`
    select e.id, e.titulo, e.empresa, e.logo_url, e.mundial, e.paises, e.sueldo_min, e.sueldo_max, e.sueldo_moneda,
      e.sueldo_periodo, e.usd_mes_min, e.usd_mes_max, e.url_postular, p.estado, p.nota, p.actualizado_en,
      (e.cerrado_en is not null or coalesce(e.vence_en <= now(), false)) as cerrado
    from postulaciones p join empleos e on e.id = p.empleo_id
    where p.lista_id = ${lista} order by p.actualizado_en desc`;
  const ahora = Date.now();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return filas.map((e: any) => ({
    id: e.id,
    ruta: rutaEmpleo(e),
    titulo: e.titulo,
    empresa: e.empresa,
    logo: e.logo_url,
    acepta: aQuienAcepta(e),
    sueldo: sueldoPublicado(e),
    cerrado: e.cerrado,
    postular: e.url_postular,
    estado: e.estado,
    nota: e.nota,
    cuando: haceCuanto(e.actualizado_en.toISOString(), ahora),
  }));
}

/** Búsquedas guardadas, con cuántas ofertas han llegado desde la última vez que la persona las miró. */
export async function leerAlertas(lista: string): Promise<Alerta[]> {
  const sql = bd();
  const filas = await sql<{ id: number; filtros: Filtros; revisado_en: Date }[]>`
    select id, filtros, revisado_en from alertas where lista_id = ${lista} order by creado_en desc`;
  return Promise.all(
    filas.map(async (a) => {
      const [c] = await sql<{ n: number }[]>`
        select count(*)::int as n from empleos_vivos
        where creado_en > ${a.revisado_en} and ${condicionesDe(a.filtros).donde}`;
      return { id: a.id, nombre: describir(a.filtros), ruta: rutaDe(a.filtros), nuevos: c.n };
    }),
  );
}
