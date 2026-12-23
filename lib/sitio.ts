export const NOMBRE = "Remotierra";
export const LEMA = "Trabaja para el mundo desde tu tierra";
export const DESCRIPCION =
  "Trabajos remotos que sí aceptan gente de tu país. Busca por país de Latinoamérica, área y sueldo, y encuentra ofertas que no piden inglés.";

/**
 * Dirección pública de la página. En Vercel se toma sola.
 * Con dominio propio, se pone en la variable NEXT_PUBLIC_SITIO_URL.
 */
export const URL_SITIO =
  process.env.NEXT_PUBLIC_SITIO_URL?.replace(/\/$/, "") ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");
