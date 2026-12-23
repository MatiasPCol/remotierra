// Países, áreas y demás opciones que muestra la página.
// Los códigos y los slugs son los mismos que usa la base de datos (ver supabase/migrations).

export type Pais = {
  codigo: string;
  slug: string;
  nombre: string;
  /** Moneda en la que se muestra el sueldo aproximado. */
  moneda: string;
  /** Formato de números y fechas. */
  local: string;
  /** Zona horaria de la ciudad principal. */
  zona: string;
  /** Otras zonas horarias del país, para reconocer desde dónde entra la persona. */
  otrasZonas?: string[];
};

// Venezuela y Cuba van en dólares: su cambio oficial no refleja lo que alguien recibe de verdad.
export const PAISES: Pais[] = [
  { codigo: "AR", slug: "argentina", nombre: "Argentina", moneda: "ARS", local: "es-AR", zona: "America/Argentina/Buenos_Aires", otrasZonas: ["America/Buenos_Aires", "America/Argentina/"] },
  { codigo: "BO", slug: "bolivia", nombre: "Bolivia", moneda: "BOB", local: "es-BO", zona: "America/La_Paz" },
  { codigo: "CL", slug: "chile", nombre: "Chile", moneda: "CLP", local: "es-CL", zona: "America/Santiago", otrasZonas: ["America/Punta_Arenas", "America/Coyhaique", "Pacific/Easter"] },
  { codigo: "CO", slug: "colombia", nombre: "Colombia", moneda: "COP", local: "es-CO", zona: "America/Bogota" },
  { codigo: "CR", slug: "costa-rica", nombre: "Costa Rica", moneda: "CRC", local: "es-CR", zona: "America/Costa_Rica" },
  { codigo: "CU", slug: "cuba", nombre: "Cuba", moneda: "USD", local: "es-CU", zona: "America/Havana" },
  { codigo: "EC", slug: "ecuador", nombre: "Ecuador", moneda: "USD", local: "es-EC", zona: "America/Guayaquil", otrasZonas: ["Pacific/Galapagos"] },
  { codigo: "SV", slug: "el-salvador", nombre: "El Salvador", moneda: "USD", local: "es-SV", zona: "America/El_Salvador" },
  { codigo: "GT", slug: "guatemala", nombre: "Guatemala", moneda: "GTQ", local: "es-GT", zona: "America/Guatemala" },
  { codigo: "HN", slug: "honduras", nombre: "Honduras", moneda: "HNL", local: "es-HN", zona: "America/Tegucigalpa" },
  { codigo: "MX", slug: "mexico", nombre: "México", moneda: "MXN", local: "es-MX", zona: "America/Mexico_City", otrasZonas: ["America/Monterrey", "America/Tijuana", "America/Cancun", "America/Merida", "America/Hermosillo", "America/Chihuahua", "America/Ciudad_Juarez", "America/Mazatlan", "America/Matamoros", "America/Ojinaga", "America/Bahia_Banderas"] },
  { codigo: "NI", slug: "nicaragua", nombre: "Nicaragua", moneda: "NIO", local: "es-NI", zona: "America/Managua" },
  { codigo: "PA", slug: "panama", nombre: "Panamá", moneda: "USD", local: "es-PA", zona: "America/Panama" },
  { codigo: "PY", slug: "paraguay", nombre: "Paraguay", moneda: "PYG", local: "es-PY", zona: "America/Asuncion" },
  { codigo: "PE", slug: "peru", nombre: "Perú", moneda: "PEN", local: "es-PE", zona: "America/Lima" },
  { codigo: "PR", slug: "puerto-rico", nombre: "Puerto Rico", moneda: "USD", local: "es-PR", zona: "America/Puerto_Rico" },
  { codigo: "DO", slug: "republica-dominicana", nombre: "República Dominicana", moneda: "DOP", local: "es-DO", zona: "America/Santo_Domingo" },
  { codigo: "UY", slug: "uruguay", nombre: "Uruguay", moneda: "UYU", local: "es-UY", zona: "America/Montevideo" },
  { codigo: "VE", slug: "venezuela", nombre: "Venezuela", moneda: "USD", local: "es-VE", zona: "America/Caracas" },
];

export type Area = {
  slug: string;
  nombre: string;
  /** Cómo suena dentro de una frase: "trabajos remotos de diseño". */
  frase: string;
  /** Cargos típicos, para que la persona sepa qué va a encontrar. */
  cargos: string;
};

export const AREAS: Area[] = [
  { slug: "desarrollo", nombre: "Desarrollo de software", frase: "desarrollo de software", cargos: "programación, DevOps, pruebas y ciberseguridad" },
  { slug: "datos-ia", nombre: "Datos e inteligencia artificial", frase: "datos e inteligencia artificial", cargos: "análisis de datos, ingeniería de datos y machine learning" },
  { slug: "diseno", nombre: "Diseño", frase: "diseño", cargos: "diseño gráfico, UX/UI y edición de video" },
  { slug: "marketing", nombre: "Marketing", frase: "marketing", cargos: "pauta digital, SEO y redes sociales" },
  { slug: "contenido", nombre: "Contenido y redacción", frase: "contenido y redacción", cargos: "redacción, traducción y creación de contenido" },
  { slug: "ventas", nombre: "Ventas", frase: "ventas", cargos: "ejecutivos comerciales, cierre de ventas y prospección" },
  { slug: "atencion-al-cliente", nombre: "Atención al cliente", frase: "atención al cliente", cargos: "servicio al cliente, soporte técnico y call center" },
  { slug: "producto-proyectos", nombre: "Producto y proyectos", frase: "producto y proyectos", cargos: "gerencia de producto, proyectos y Scrum" },
  { slug: "administracion", nombre: "Administración y operaciones", frase: "administración y operaciones", cargos: "asistencia virtual, compras, logística y operaciones" },
  { slug: "recursos-humanos", nombre: "Recursos humanos", frase: "recursos humanos", cargos: "selección, nómina y bienestar" },
  { slug: "finanzas", nombre: "Finanzas y contabilidad", frase: "finanzas y contabilidad", cargos: "contabilidad, análisis financiero y auditoría" },
  { slug: "legal", nombre: "Legal", frase: "derecho y temas legales", cargos: "asistencia legal, cumplimiento y contratos" },
  { slug: "salud", nombre: "Salud", frase: "salud", cargos: "facturación médica, atención a pacientes e investigación clínica" },
  { slug: "educacion", nombre: "Educación", frase: "educación", cargos: "clases en línea, tutorías y diseño de cursos" },
  { slug: "ingenieria", nombre: "Ingeniería e investigación", frase: "ingeniería e investigación", cargos: "ingeniería mecánica, eléctrica, civil e investigación" },
  { slug: "otras", nombre: "Otras áreas", frase: "otras áreas", cargos: "cargos que no caben en las demás categorías" },
];

export const NIVELES: Record<string, string> = {
  junior: "Sin mucha experiencia",
  intermedio: "Nivel intermedio",
  senior: "Senior",
  liderazgo: "Liderazgo",
};

export const TIPOS: Record<string, string> = {
  "tiempo-completo": "Tiempo completo",
  "medio-tiempo": "Medio tiempo",
  contrato: "Por contrato",
  temporal: "Temporal",
  practicas: "Prácticas",
  voluntariado: "Voluntariado",
  otro: "Otro",
};

/** Sueldo mínimo en dólares al mes que se puede pedir en los filtros. */
export const SUELDOS = [1000, 1500, 2000, 3000, 5000];

export const ESTADOS = {
  guardado: "Guardado",
  postulado: "Ya me postulé",
  entrevista: "En entrevistas",
  oferta: "Me hicieron oferta",
  descartado: "Descartado",
} as const;

export type Estado = keyof typeof ESTADOS;

export const FUENTES: Record<string, { nombre: string; url: string }> = {
  himalayas: { nombre: "Himalayas", url: "https://himalayas.app" },
  jobicy: { nombre: "Jobicy", url: "https://jobicy.com" },
};

const porSlug = new Map(PAISES.map((p) => [p.slug, p]));
const porCodigo = new Map(PAISES.map((p) => [p.codigo, p]));
const areaPorSlug = new Map(AREAS.map((a) => [a.slug, a]));

export const paisDe = (slug: string | null | undefined) => (slug ? porSlug.get(slug) : undefined);
export const paisDeCodigo = (codigo: string) => porCodigo.get(codigo);
export const areaDe = (slug: string | null | undefined) => (slug ? areaPorSlug.get(slug) : undefined);

/** Adivina el país por la zona horaria del navegador. No usa la ubicación ni la dirección IP. */
export function paisPorZona(zona: string): Pais | undefined {
  return PAISES.find(
    (p) => p.zona === zona || p.otrasZonas?.some((z) => (z.endsWith("/") ? zona.startsWith(z) : z === zona)),
  );
}
