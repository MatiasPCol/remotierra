import "server-only";
import postgres from "postgres";
import { CERTIFICADO_SUPABASE } from "./certificado-supabase";

// Conexión de la página con su base de datos (Postgres en Supabase).
// Entra con el usuario "web_app", que solo puede leer empleos y manejar las listas de los visitantes.

function conectar() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Falta DATABASE_URL. Cópiala de .env.local o ponla en las variables de entorno de Vercel.");
  }
  return postgres(url, {
    prepare: false, // el puerto 6543 de Supabase reparte conexiones y no admite consultas preparadas
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: { ca: CERTIFICADO_SUPABASE, rejectUnauthorized: true },
    types: {
      entero: { to: 20, from: [20], parse: Number, serialize: String },
      decimal: { to: 1700, from: [1700], parse: Number, serialize: String },
    },
  });
}

type Sql = ReturnType<typeof conectar>;
const global = globalThis as typeof globalThis & { __bd?: Sql };

/** Una sola conexión por servidor, que se abre la primera vez que se usa. */
export function bd(): Sql {
  return (global.__bd ??= conectar());
}
