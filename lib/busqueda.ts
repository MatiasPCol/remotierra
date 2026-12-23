// Convierte lo que escribe la persona en una búsqueda para Postgres.
// La mayoría de ofertas vienen en inglés, así que cada palabra en español también busca sus equivalentes:
// "diseñador" encuentra "Product Designer".

/** Clave: palabra o frase sin tildes. Valor: alternativas; "a b" significa que deben estar las dos palabras. */
const EQUIVALENTES: Record<string, string[]> = {
  "atencion al cliente": ["customer support", "customer service", "customer success", "call center", "servicio cliente"],
  "servicio al cliente": ["customer support", "customer service", "customer success", "call center", "atencion cliente"],
  "asistente virtual": ["virtual assistant", "executive assistant"],
  "recursos humanos": ["human resources", "hr", "recruiter", "talent", "people"],
  "redes sociales": ["social media", "community manager"],
  "community manager": ["social media"],
  "diseno grafico": ["graphic design", "graphic designer"],
  "disenador grafico": ["graphic design", "graphic designer"],
  "disenadora grafica": ["graphic design", "graphic designer"],
  "editor de video": ["video editor"],
  "edicion de video": ["video editor", "video editing"],
  "cientifico de datos": ["data scientist", "data science"],
  "analista de datos": ["data analyst", "data analytics"],
  "ingeniero de datos": ["data engineer"],
  "inteligencia artificial": ["ai", "machine learning", "artificial intelligence"],
  "gerente de proyecto": ["project manager"],
  "gerente de proyectos": ["project manager"],
  "gerente de producto": ["product manager", "product owner"],
  "bienes raices": ["real estate"],
  "desarrollador web": ["web developer", "frontend", "full stack"],
  "pagina web": ["web developer", "web designer"],
  "entrada de datos": ["data entry"],
  "digitador": ["data entry"],
  abogado: ["lawyer", "attorney", "paralegal", "legal"],
  administrador: ["administrator", "administrative", "manager"],
  administrativo: ["administrative", "admin"],
  agente: ["agent"],
  analista: ["analyst"],
  animador: ["animator", "motion"],
  arquitecto: ["architect"],
  asesor: ["advisor", "consultant", "sales"],
  asistente: ["assistant"],
  auditor: ["audit"],
  auxiliar: ["assistant"],
  bilingue: ["bilingual"],
  celular: ["mobile"],
  ciberseguridad: ["cybersecurity", "security"],
  cobranza: ["collections"],
  cobranzas: ["collections"],
  comercial: ["sales", "business development"],
  compras: ["procurement", "purchasing", "buyer"],
  consultor: ["consultant"],
  contabilidad: ["accounting", "accountant", "bookkeeper", "contador"],
  contador: ["accountant", "accounting", "bookkeeper", "contabilidad"],
  contenido: ["content"],
  coordinador: ["coordinator"],
  datos: ["data"],
  desarrollador: ["developer", "engineer", "programador", "desarrollo"],
  desarrollo: ["developer", "development"],
  director: ["head"],
  disenador: ["designer", "design", "diseno"],
  diseno: ["design", "designer", "disenador"],
  docente: ["teacher", "tutor", "instructor", "profesor"],
  economista: ["economist", "economics"],
  editor: ["editing"],
  electrico: ["electrical"],
  enfermera: ["nurse", "nursing"],
  enfermero: ["nurse", "nursing"],
  espanol: ["spanish"],
  estadistica: ["statistics", "statistician"],
  finanzas: ["finance", "financial"],
  financiero: ["finance", "financial"],
  fotografo: ["photographer"],
  gerente: ["manager"],
  ilustrador: ["illustrator"],
  ingeniero: ["engineer", "engineering", "ingenieria"],
  ingenieria: ["engineer", "engineering", "ingeniero"],
  ingles: ["english"],
  investigador: ["researcher", "research"],
  juridico: ["legal", "paralegal"],
  legal: ["paralegal", "attorney"],
  logistica: ["logistics", "supply chain"],
  maestro: ["teacher", "tutor", "instructor", "profesor"],
  mecanico: ["mechanical"],
  medico: ["medical", "physician", "clinical"],
  mercadeo: ["marketing"],
  mercadotecnia: ["marketing"],
  nomina: ["payroll"],
  nutricionista: ["nutritionist", "dietitian"],
  pauta: ["ads", "paid media", "media buyer"],
  periodista: ["journalist", "writer", "reporter"],
  practicas: ["intern", "internship"],
  practicante: ["intern", "internship"],
  profesor: ["teacher", "tutor", "instructor", "docente"],
  programacion: ["developer", "software", "programmer"],
  programador: ["developer", "programmer", "engineer", "desarrollador"],
  proyectos: ["project"],
  psicologo: ["psychologist", "therapist", "psychology"],
  publicidad: ["advertising", "ads"],
  reclutador: ["recruiter", "talent acquisition", "seleccion"],
  recepcionista: ["receptionist"],
  redactor: ["writer", "copywriter", "redaccion"],
  redaccion: ["writer", "copywriter", "writing", "redactor"],
  salud: ["health", "healthcare", "medical"],
  secretaria: ["assistant", "administrative"],
  seguridad: ["security"],
  seguros: ["insurance"],
  soporte: ["support", "help desk"],
  supervisor: ["team lead", "lead"],
  tecnico: ["technician", "technical"],
  traductor: ["translator", "interpreter", "translation"],
  traduccion: ["translator", "translation"],
  tutor: ["teacher", "instructor"],
  vendedor: ["sales", "closer", "ventas"],
  ventas: ["sales", "closer", "account executive", "vendedor"],
};

// No aportan nada en una página donde todo es trabajo remoto.
const SOBRAN = new Set(
  ("a al ante busco con de del desde el en empleo empleos home la las lo los office oferta ofertas para por que quiero " +
    "remota remotas remoto remotos sin the trabajar trabajo trabajos un una vacante vacantes y").split(" "),
);

export function sinTildes(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** "diseñadora" y "diseñadores" se buscan como "disenador". */
function raices(palabra: string): string[] {
  const formas = [palabra];
  if (palabra.endsWith("es") && palabra.length > 5) formas.push(palabra.slice(0, -2));
  if (palabra.endsWith("s") && palabra.length > 4) formas.push(palabra.slice(0, -1));
  for (const f of [...formas]) {
    if (f.endsWith("ora")) formas.push(f.slice(0, -1));
    if (f.endsWith("a") && f.length > 5) formas.push(f.slice(0, -1) + "o");
  }
  return formas;
}

const limpiar = (texto: string) => sinTildes(texto).replace(/[^a-z0-9+#.\s-]/g, " ").replace(/\s+/g, " ").trim();
const pieza = (texto: string) => texto.replace(/[^a-z0-9]/g, " ").trim().split(/\s+/).filter(Boolean);

/** "customer support" -> (customer:* & support:*) */
function comoConsulta(alternativa: string): string {
  const partes = pieza(alternativa).map((p) => (p.length <= 2 ? p : `${p}:*`));
  return partes.length > 1 ? `(${partes.join(" & ")})` : (partes[0] ?? "");
}

function grupo(original: string, alternativas: string[]): string {
  const opciones = [...new Set([original, ...alternativas].map(comoConsulta).filter(Boolean))];
  return opciones.length > 1 ? `(${opciones.join(" | ")})` : (opciones[0] ?? "");
}

/**
 * Devuelve el texto para to_tsquery, o null si no hay nada que buscar.
 * Solo contiene letras, números y los operadores que se ponen aquí, así que nunca falla por lo que escriban.
 */
export function aTsquery(texto: string): string | null {
  let resto = ` ${limpiar(texto).slice(0, 100)} `;
  const grupos: string[] = [];

  // Primero las frases completas, porque "atención al cliente" es más que sus palabras sueltas.
  for (const [frase, alternativas] of Object.entries(EQUIVALENTES)) {
    if (!frase.includes(" ") || !resto.includes(` ${frase} `)) continue;
    const propias = frase.split(" ").filter((p) => !SOBRAN.has(p)).join(" ");
    grupos.push(grupo(propias, alternativas));
    resto = resto.replace(` ${frase} `, " ");
  }

  for (const palabra of resto.trim().split(" ")) {
    if (!palabra || SOBRAN.has(palabra)) continue;
    const clave = raices(palabra).find((r) => EQUIVALENTES[r]);
    grupos.push(grupo(clave ?? palabra, clave ? [palabra, ...EQUIVALENTES[clave]] : []));
    if (grupos.length >= 8) break;
  }

  const consulta = grupos.filter(Boolean).join(" & ");
  return consulta || null;
}
