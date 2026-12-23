import "server-only";
import { createHmac } from "node:crypto";
import { bd } from "./bd";

/**
 * Vercel guarda copias de las respuestas públicas. Con "Vary" guarda una por cada tipo de origen,
 * para que una copia hecha para esta página nunca se le entregue a otro sitio.
 */
export const SOLO_ESTA_PAGINA = { Vary: "Sec-Fetch-Site", "Cross-Origin-Resource-Policy": "same-origin", "X-Robots-Tag": "noindex" };

export const error = (mensaje: string, estado: number) =>
  Response.json({ error: mensaje }, { status: estado, headers: { ...SOLO_ESTA_PAGINA, "Cache-Control": "no-store" } });

/**
 * La API es para esta página, no para otros sitios: las fuentes de empleo piden no repartir sus ofertas a terceros.
 * El navegador siempre dice desde qué sitio sale cada petición, y aquí se rechazan las ajenas.
 */
export function vieneDeOtroSitio(peticion: Request): boolean {
  const sitio = peticion.headers.get("sec-fetch-site");
  if (sitio && sitio !== "same-origin" && sitio !== "none") return true;
  const origen = peticion.headers.get("origin");
  if (!origen) return false;
  try {
    return new URL(origen).host !== (peticion.headers.get("x-forwarded-host") ?? peticion.headers.get("host"));
  } catch {
    return true;
  }
}

/** Cuenta los intentos de cada visitante. No guarda la dirección IP, solo una huella que cambia según la acción. */
export async function permitir(peticion: Request, accion: string, maximo: number, minutos: number): Promise<boolean> {
  const ip = peticion.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const secreto = process.env.SECRETO_LIMITES;
  if (!secreto) throw new Error("Falta SECRETO_LIMITES en las variables de entorno.");
  const clave = createHmac("sha256", secreto).update(`${accion}:${ip}`).digest("hex").slice(0, 32);
  const ventana = new Date(Math.floor(Date.now() / (minutos * 60_000)) * minutos * 60_000);
  const [f] = await bd()`
    insert into limites (clave, ventana) values (${clave}, ${ventana})
    on conflict (clave, ventana) do update set usos = limites.usos + 1
    returning usos`;
  return f.usos <= maximo;
}
