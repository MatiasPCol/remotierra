// Convierte las ofertas de cada fuente al formato de la tabla "empleos".
// Este archivo no usa nada propio de Deno ni de Node, para poder probarlo en los dos.

import { codigoDe } from "./paises.ts";

/** Paises de habla hispana de Latinoamerica que cubre la pagina. */
export const LATAM = [
  "AR", "BO", "CL", "CO", "CR", "CU", "DO", "EC", "SV", "GT",
  "HN", "MX", "NI", "PA", "PY", "PE", "PR", "UY", "VE",
];

/** Al subir este numero, el importador vuelve a procesar todas las ofertas con las reglas nuevas. */
export const VERSION_REGLAS = 3;

export type Tasas = Record<string, number>;

export type Fila = {
  fuente: "himalayas" | "jobicy";
  fuente_id: string;
  titulo: string;
  empresa: string;
  empresa_slug: string;
  logo_url: string | null;
  resumen: string;
  descripcion_html: string;
  idioma: "es" | "en" | "pt" | "otro";
  pide_ingles: boolean;
  tipo: string;
  niveles: string[];
  areas: string[];
  etiquetas: string[];
  mundial: boolean;
  paises: string[];
  regiones: string[];
  husos: number[] | null;
  sueldo_min: number | null;
  sueldo_max: number | null;
  sueldo_moneda: string | null;
  sueldo_periodo: string | null;
  usd_mes_min: number | null;
  usd_mes_max: number | null;
  url_postular: string;
  url_fuente: string;
  publicado_en: string;
  vence_en: string | null;
};

// Texto ---------------------------------------------------------------------

const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", middot: "·", eacute: "é", aacute: "á",
  iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", euro: "€", pound: "£", trade: "™", reg: "®",
};

export function decodificar(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (todo, e: string) => {
    if (e[0] !== "#") return ENTIDADES[e.toLowerCase()] ?? todo;
    const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : " ";
  });
}

export function aTexto(html: string): string {
  return decodificar(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function aSlug(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}

function recortar(texto: string, largo: number): string {
  if (texto.length <= largo) return texto;
  const corte = texto.slice(0, largo);
  return corte.slice(0, Math.max(corte.lastIndexOf(" "), largo - 30)).replace(/[\s,.;:–-]+$/, "") + "…";
}

const CONECTORES = new Set("a al con de del desde e el en la las los o para por sin un una y".split(" "));

/** "CONSULTOR SAP ABAP" -> "Consultor SAP ABAP". Las palabras cortas suelen ser siglas y se dejan igual. */
function sinGritar(titulo: string): string {
  const letras = titulo.replace(/[^\p{L}]/gu, "");
  if (letras.length < 10 || letras !== letras.toUpperCase()) return titulo;
  return titulo.replace(/\p{L}+/gu, (palabra, donde: number) => {
    if (donde > 0 && CONECTORES.has(palabra.toLowerCase())) return palabra.toLowerCase();
    return palabra.length >= 5 ? palabra[0] + palabra.slice(1).toLowerCase() : palabra;
  });
}

/** Quita codigos internos y restos que ensucian los titulos: "#147104 - Java Engineer" -> "Java Engineer". */
export function limpiarTitulo(titulo: string): string {
  // La fuente corta los titulos en 80 letras: la ultima palabra puede venir a medias, asi que se quita.
  const completo = titulo.length < 80 ? titulo : titulo.replace(/\s+\S*$/, "") + "…";
  const limpio = sinGritar(decodificar(completo)).replace(/\s+/g, " ").trim()
    .replace(/^#?\d{3,}\s*[-–:|]\s*/, "")
    .replace(/^#\d+\s+/, "")
    .replace(/^[A-Z]\d{2,4}[A-Z]\s+(?=[A-Z])/, "")
    .replace(/^\[[^\]]*\]\s*/, "")
    .replace(/\s*[([](?:100% |fully )?remot[eoa][^)\]]*[)\]]?\s*$/i, "")
    .replace(/\s*[-–|]\s*(?:100% )?remot[eoa]\s*$/i, "");
  // Si quedo un parentesis abierto al final, se quita desde ahi.
  const abre = limpio.lastIndexOf("(");
  const sinCola = abre > 3 && !limpio.slice(abre).includes(")") ? limpio.slice(0, abre) : limpio;
  const final = sinCola.replace(/\s+(and|or|of|for|with|y|o|de|para|&)\s*$/i, "").replace(/[\s,|·–-]+$/, "").trim();
  return recortar(final.length >= 3 ? final : decodificar(titulo).trim(), 140);
}

const ETIQUETA_SEGURA: Record<string, string> = {
  p: "p", ul: "ul", ol: "ol", li: "li", strong: "strong", b: "strong", em: "em", i: "em",
  h1: "h3", h2: "h3", h3: "h3", h4: "h4", h5: "h4", h6: "h4", br: "br", blockquote: "blockquote",
};

/**
 * Reconstruye el HTML dejando solo etiquetas de texto y sin ningun atributo.
 * Todo lo demas se escapa, asi que el resultado no puede traer codigo ni enlaces.
 */
export function limpiarHtml(html: string): string {
  const escapar = (t: string) => t.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const limpio = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|svg|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, "");
  const abiertas: string[] = [];
  let salida = "";
  let desde = 0;
  for (const m of limpio.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^<>]*>/gi)) {
    salida += escapar(limpio.slice(desde, m.index));
    desde = m.index + m[0].length;
    const etiqueta = ETIQUETA_SEGURA[m[2].toLowerCase()];
    if (!etiqueta) { salida += " "; continue; }
    if (etiqueta === "br") { salida += "<br>"; continue; }
    if (!m[1]) { abiertas.push(etiqueta); salida += `<${etiqueta}>`; continue; }
    const i = abiertas.lastIndexOf(etiqueta);
    if (i < 0) continue;
    while (abiertas.length > i) salida += `</${abiertas.pop()}>`;
  }
  salida += escapar(limpio.slice(desde));
  while (abiertas.length) salida += `</${abiertas.pop()}>`;
  return salida
    .replace(/(?:\s|&nbsp;)+/g, " ")
    .replace(/<(p|li|h3|h4|strong|em|blockquote)>(?:\s|<br>)*<\/\1>/g, "")
    .trim();
}

// Idioma --------------------------------------------------------------------

const PISTAS: [Fila["idioma"], RegExp][] = [
  ["es", /\b(el|los|las|del|con|una|para|nuestro|nuestra|experiencia|trabajo|equipo|buscamos|y|años|conocimientos|desarrollo)\b/gi],
  ["en", /\b(the|and|to|of|for|with|you|our|we|are|will|your|team|is|in)\b/gi],
  ["pt", /\b(não|você|são|nossa|nosso|uma|com|em|experiência|vaga|equipe|da|do|os|conhecimento|desenvolvimento)\b/gi],
];

export function detectarIdioma(texto: string): Fila["idioma"] {
  const muestra = texto.slice(0, 4000);
  const puntos = PISTAS.map(([idioma, r]) => [idioma, (muestra.match(r) ?? []).length] as const)
    .sort((a, b) => b[1] - a[1]);
  return puntos[0][1] >= 5 ? puntos[0][0] : "otro";
}

// Areas ---------------------------------------------------------------------

const AREA_POR_CATEGORIA: Record<string, string> = {
  // Himalayas
  "developer": "desarrollo", "data science": "datos-ia", "design": "diseno", "marketing": "marketing",
  "growth": "marketing", "content creator": "contenido", "sales": "ventas", "customer service": "atencion-al-cliente",
  "product": "producto-proyectos", "management": "producto-proyectos", "operations": "administracion",
  "logistics": "administracion", "human resources": "recursos-humanos", "finance": "finanzas", "legal": "legal",
  "healthcare": "salud", "education": "educacion", "hardware engineer": "ingenieria", "research & development": "ingenieria",
  // Jobicy
  "admin & virtual assistance": "administracion", "admin & virtual assistant": "administracion",
  "business development": "ventas", "content & editorial": "contenido", "creative & design": "diseno",
  "customer support & success": "atencion-al-cliente", "customer success": "atencion-al-cliente",
  "technical support": "atencion-al-cliente", "cybersecurity": "desarrollo", "data science & analytics": "datos-ia",
  "devops & infrastructure": "desarrollo", "education & e-learning": "educacion", "finance & accounting": "finanzas",
  "healthcare & medical": "salud", "hr & recruiting": "recursos-humanos", "legal & compliance": "legal",
  "marketing & sales": "marketing", "product & operations": "producto-proyectos",
  "project & program management": "producto-proyectos", "project management": "producto-proyectos",
  "qa & testing": "desarrollo", "seo": "marketing", "software engineering": "desarrollo",
  "web, ui & ux design": "diseno", "web & app design": "diseno",
};

const AREA_POR_PALABRA: [RegExp, string][] = [
  [/\b(tutor|teacher|instructor|curriculum|e-?learning|academic|docente|profesor)/, "educacion"],
  [/\b(nurse|medical|clinical|physician|therapist|pharma|patient|enfermer|médic)/, "salud"],
  [/\b(attorney|lawyer|paralegal|legal|compliance|regulatory|abogad)/, "legal"],
  [/\b(recruit|talent|human resources|people (ops|operations|partner)|hr |reclutador|selecci[oó]n)/, "recursos-humanos"],
  [/\b(accountant|accounting|bookkeep|finance|financial|payroll|tax|audit|controller|investment|bank|billing|treasury|underwrit|valuation|appraisal|risk|transaction|contab|contador|tesorer)/, "finanzas"],
  [/\b(seo|ads|paid (search|social|media)|marketing|growth|media buyer|brand|community manager|mercadeo)/, "marketing"],
  [/\b(designer|design|ux|ui|illustrat|motion|video editor|creative|diseñ)/, "diseno"],
  [/\b(product manage|product owner|project manage|program manage|estimator|scrum|change manager|service level|proyectos)/, "producto-proyectos"],
  [/\b(data|machine learning|analytics|scientist|datos)\b/, "datos-ia"],
  [/\b(developer|software|devops|programmer|full.?stack|back.?end|front.?end|qa|sre|cloud|security|salesforce|sap|erp|it |systems|desarroll|programador)/, "desarrollo"],
  [/\b(support|customer|success|help desk|call center|atenci[oó]n|soporte)/, "atencion-al-cliente"],
  [/\b(sales|account executive|business development|closer|setter|sdr|bdr|cold caller|lead manager|ventas|asesor|comercial)/, "ventas"],
  [/\b(writer|content|translat|editor|copy|journalist|linguist|interpreter|redactor|traduc)/, "contenido"],
  [/\b(assistant|operations|admin|procurement|purchasing|logistics|supply|coordinator|buyer|executive|asistente|compras|coordinador)/, "administracion"],
  [/\b(engineer|architect|mechanical|electrical|civil|hardware|research|ingenier)/, "ingenieria"],
];

export function areasDe(padres: string[], titulo: string, categorias: string[]): string[] {
  const directas = [...new Set(padres.map((p) => AREA_POR_CATEGORIA[p.toLowerCase().trim()]).filter(Boolean))];
  if (directas.length) return directas.slice(0, 3);
  for (const texto of [titulo, categorias.join(" | ").replace(/-/g, " ")]) {
    const encontrada = AREA_POR_PALABRA.find(([r]) => r.test(texto.toLowerCase() + " "));
    if (encontrada) return [encontrada[1]];
  }
  return ["otras"];
}

// Sueldo --------------------------------------------------------------------

/** Cuantas veces cabe cada periodo en un mes de tiempo completo (40 horas por semana). */
const POR_MES: Record<string, number> = { hora: 173.33, semana: 4.333, quincena: 2.1667, mes: 1, ano: 1 / 12 };

const PERIODO: Record<string, string> = {
  hourly: "hora", hour: "hora", daily: "", weekly: "semana", week: "semana", fortnightly: "quincena",
  monthly: "mes", month: "mes", annual: "ano", yearly: "ano", year: "ano",
};

/**
 * Las fuentes a veces se equivocan en el periodo. Se corrige cuando es evidente y, si hay duda, se deja vacio:
 * la pagina muestra la cifra y avisa que no se sabe cada cuanto la pagan.
 */
function periodoReal(periodo: string, usd: number, texto: string): string | null {
  if (periodo === "ano" && usd < 3600) return "mes"; // nadie paga US$1.600 al ano: es el sueldo del mes
  if (periodo === "ano" && usd < 6000) return null;
  if (periodo === "mes" && usd > 25000) return "ano";
  if (periodo === "hora" && usd > 400) return null;
  if ((periodo === "semana" || periodo === "quincena") && !/week|seman|quincen/i.test(texto)) return null;
  return periodo;
}

export function sueldoDe(min: unknown, max: unknown, moneda: unknown, periodo: unknown, tasas: Tasas, texto = "") {
  const numero = (v: unknown) => (typeof v === "number" || typeof v === "string") && Number(v) > 0 ? Number(v) : null;
  let desde = numero(min), hasta = numero(max);
  const nada = { sueldo_min: null, sueldo_max: null, sueldo_moneda: null, sueldo_periodo: null, usd_mes_min: null, usd_mes_max: null };
  if (desde === null && hasta === null) return nada;
  if (desde !== null && hasta !== null && desde > hasta) [desde, hasta] = [hasta, desde];
  const m = typeof moneda === "string" && /^[A-Z]{3}$/.test(moneda) ? moneda : null;
  const dicho = PERIODO[String(periodo ?? "").toLowerCase()];
  if (!m || !dicho) return nada;
  const p = tasas[m] ? periodoReal(dicho, (hasta ?? desde)! / tasas[m], texto) : dicho;
  const aUsd = (v: number | null) => {
    if (v === null || p === null || !tasas[m]) return null;
    const usd = (v / tasas[m]) * POR_MES[p];
    // Fuera de este rango casi siempre es un error de digitacion en la oferta.
    return usd >= 150 && usd <= 60000 ? Math.round(usd) : null;
  };
  return { sueldo_min: desde, sueldo_max: hasta, sueldo_moneda: m, sueldo_periodo: p, usd_mes_min: aUsd(desde), usd_mes_max: aUsd(hasta) };
}

// Filtros de calidad ----------------------------------------------------------

const DICE_REMOTO = new RegExp([
  "remot[eoa]", "home ?office", "teletrabaj", "trabaj\\w* (en|desde) (tu |su |la )?(casa|hogar)", "desde (tu |su |la )?(casa|hogar)",
  "work(ing)? from (home|anywhere)", "wfh", "cualquier lugar", "anywhere", "distributed (team|company)", "a distancia",
  "(modalidad|trabajo|docente|profesora?|clases|asistente|100%) virtual", "virtual (assistant|team|position|role|office)",
].join("|"), "i");

/**
 * Las fuentes marcan como remotas algunas ofertas que no lo son. Si acepta varios paises, tiene que ser remota.
 * Si acepta uno solo, se exige que el aviso lo diga.
 */
export function confirmaRemoto(paises: string[], mundial: boolean, titulo: string, texto: string): boolean {
  return mundial || paises.length > 1 || DICE_REMOTO.test(titulo) || DICE_REMOTO.test(texto);
}

/** Trabajos para plataformas de contenido adulto: no van en esta pagina. */
export function esAdulto(titulo: string, texto: string): boolean {
  return /\b(18\+|nsfw|only ?fans|adult|fan chat|cam ?girl|webcam model)/i.test(titulo) ||
    /\b(only ?fans|nsfw|webcam model|cam ?girls?|adult (content|entertainment) (creator|platform|industry|site|company))/i.test(texto);
}

// Himalayas -------------------------------------------------------------------

const TIPO: Record<string, string> = {
  "full time": "tiempo-completo", "full-time": "tiempo-completo", "part time": "medio-tiempo", "part-time": "medio-tiempo",
  contractor: "contrato", contract: "contrato", freelance: "contrato", temporary: "temporal", intern: "practicas",
  internship: "practicas", volunteer: "voluntariado",
};

const NIVEL: Record<string, string> = {
  "entry-level": "junior", junior: "junior", "mid-level": "intermedio", midweight: "intermedio", senior: "senior",
  manager: "liderazgo", director: "liderazgo", executive: "liderazgo",
};

const unicos = (valores: (string | undefined)[]) => [...new Set(valores.filter((v): v is string => Boolean(v)))];
const lista = (v: unknown): string[] => (Array.isArray(v) ? v : v ? [v] : []).map(String);
const fecha = (segundos: unknown) => typeof segundos === "number" && segundos > 0 ? new Date(segundos * 1000).toISOString() : null;
const logo = (url: unknown) => typeof url === "string" && /^https:\/\/[^\s"'<>]+$/.test(url) ? url : null;

// deno-lint-ignore no-explicit-any
export function desdeHimalayas(j: any, tasas: Tasas): Fila | null {
  if (!j?.guid || !j.title || !j.companyName || !j.applicationLink) return null;
  if (!/^https:\/\/himalayas\.app\//.test(j.applicationLink) || !/^https:\/\/himalayas\.app\//.test(j.guid)) return null;
  const texto = aTexto(j.description ?? "");
  if (esAdulto(j.title, texto)) return null;
  const publicado = fecha(j.pubDate);
  if (!publicado) return null;

  const nombres = lista(j.locationRestrictions);
  const codigos = unicos(nombres.map(codigoDe));
  const mundial = nombres.length === 0 || codigos.length > 200;
  const paises = mundial ? [] : codigos.sort();
  if (!mundial && !paises.some((p) => LATAM.includes(p))) return null;
  if (!confirmaRemoto(paises, mundial, j.title, texto)) return null;

  const husos = Array.isArray(j.timezoneRestrictions) ? j.timezoneRestrictions.filter((n: unknown) => typeof n === "number") : [];
  const categorias = lista(j.categories);
  const titulo = limpiarTitulo(j.title);
  const idioma = detectarIdioma(texto);
  return {
    fuente: "himalayas",
    fuente_id: j.guid,
    titulo,
    empresa: decodificar(j.companyName).trim(),
    empresa_slug: aSlug(j.companySlug || j.companyName) || "empresa",
    logo_url: logo(j.companyLogo),
    resumen: recortar(aTexto(j.excerpt || "") || texto, 260),
    descripcion_html: limpiarHtml(j.description ?? ""),
    idioma,
    pide_ingles: idioma === "en" || /ingl[eé]s|english|bilingual|biling[uü]e/i.test(`${j.title} ${texto}`),
    tipo: TIPO[String(j.employmentType ?? "").toLowerCase()] ?? "otro",
    niveles: unicos(lista(j.seniority).map((n) => NIVEL[n.toLowerCase()])),
    areas: areasDe(lista(j.parentCategories), titulo, categorias),
    etiquetas: categorias.slice(0, 6).map((c) => c.replace(/-/g, " ")),
    mundial,
    paises,
    regiones: [],
    // Si acepta casi todas las zonas horarias, en la practica no pide ninguna.
    husos: husos.length === 0 || husos.length >= 24 ? null : husos,
    ...sueldoDe(j.minSalary, j.maxSalary, j.currency, j.salaryPeriod ?? "annual", tasas, texto),
    url_postular: j.applicationLink,
    url_fuente: j.guid,
    publicado_en: publicado,
    vence_en: fecha(j.expiryDate),
  };
}

// Jobicy ----------------------------------------------------------------------

const REGION: Record<string, string> = { europe: "Europa", emea: "Europa, Medio Oriente y África", apac: "Asia y Pacífico" };

// deno-lint-ignore no-explicit-any
export function desdeJobicy(j: any, tasas: Tasas): Fila | null {
  if (!j?.id || !j.jobTitle || !j.companyName || !/^https:\/\/jobicy\.com\//.test(j.url ?? "")) return null;
  const texto = aTexto(j.jobDescription ?? "");
  const tituloCrudo = decodificar(j.jobTitle);
  if (esAdulto(tituloCrudo, texto)) return null;
  const publicado = new Date(j.pubDate);
  if (Number.isNaN(publicado.getTime())) return null;

  const lugares = decodificar(String(j.jobGeo ?? "")).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const mundial = lugares.includes("anywhere");
  const paises = mundial ? [] : unicos(lugares.flatMap((l) => l === "latam" ? [...LATAM, "BR"] : REGION[l] ? [] : [codigoDe(l)])).sort();
  if (!mundial && !paises.some((p) => LATAM.includes(p))) return null;
  if (!confirmaRemoto(paises, mundial, tituloCrudo, texto)) return null;

  const vence = j.expiryDate ? new Date(j.expiryDate) : null;
  const titulo = limpiarTitulo(tituloCrudo);
  const idioma = detectarIdioma(texto);
  const industrias = lista(j.jobIndustry).map(decodificar);
  return {
    fuente: "jobicy",
    fuente_id: String(j.id),
    titulo,
    empresa: decodificar(j.companyName).trim(),
    empresa_slug: aSlug(j.companySlug || j.companyName) || "empresa",
    logo_url: logo(j.companyLogo),
    resumen: recortar(aTexto(j.jobExcerpt || "") || texto, 260),
    descripcion_html: limpiarHtml(j.jobDescription ?? ""),
    idioma,
    pide_ingles: idioma === "en" || /ingl[eé]s|english|bilingual|biling[uü]e/i.test(`${tituloCrudo} ${texto}`),
    tipo: TIPO[lista(j.jobType)[0]?.toLowerCase() ?? ""] ?? "otro",
    niveles: unicos(lista(j.jobLevelSlugs).map((n) => NIVEL[n])),
    areas: areasDe(industrias, titulo, []),
    etiquetas: industrias.slice(0, 6),
    mundial,
    paises,
    regiones: unicos(lugares.map((l) => REGION[l])),
    husos: null,
    ...sueldoDe(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, tasas, texto),
    url_postular: j.url,
    url_fuente: j.url,
    publicado_en: publicado.toISOString(),
    vence_en: vence && !Number.isNaN(vence.getTime()) ? vence.toISOString() : null,
  };
}
