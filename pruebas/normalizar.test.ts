// Pruebas de las reglas del importador. Correr con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  areasDe, aSlug, confirmaRemoto, desdeHimalayas, desdeJobicy, detectarIdioma, esAdulto, limpiarHtml, limpiarTitulo, sueldoDe,
} from "../supabase/functions/importar-empleos/normalizar.ts";

const tasas = { USD: 1, COP: 4000, EUR: 0.9 };

const oferta = (cambios = {}) => ({
  guid: "https://himalayas.app/companies/acme/jobs/designer-1",
  applicationLink: "https://himalayas.app/companies/acme/jobs/designer-1?utm_source=api",
  title: "Product Designer", companyName: "Acme", companySlug: "acme", companyLogo: "https://cdn-images.himalayas.app/x",
  description: "<p>We are looking for a designer to join our team and work with you on the product.</p>",
  excerpt: "Design things", employmentType: "Full Time", seniority: ["Senior"], categories: ["Product-Designer"],
  parentCategories: ["Design"], locationRestrictions: ["Colombia", "Mexico"], timezoneRestrictions: [-5, -6],
  minSalary: 24000, maxSalary: 36000, currency: "USD", salaryPeriod: "annual", pubDate: 1797900000, expiryDate: 1799900000,
  ...cambios,
});

test("el HTML limpio no deja pasar codigo, atributos ni enlaces", () => {
  const sucio = `<p onclick="x()">Hola <a href="javascript:alert(1)">aqui</a></p><script>alert(1)</script><img src=x onerror=alert(1)><h1>Titulo</h1><ul><li>uno<li>dos</ul><svg><script>1</script></svg>`;
  const limpio = limpiarHtml(sucio);
  assert.doesNotMatch(limpio, /script|onclick|onerror|href|javascript|<img|<a|<svg/i);
  assert.match(limpio, /<p>Hola\s+aqui\s*<\/p>/);
  assert.match(limpio, /<h3>Titulo<\/h3>/);
  for (const e of ["ul", "li", "p"]) assert.equal(limpio.split(`<${e}>`).length, limpio.split(`</${e}>`).length, `etiquetas ${e} parejas`);
});

test("trucos para colar etiquetas quedan como texto", () => {
  for (const t of ["<<script>alert(1)</script>", "<scr<script>ipt>alert(1)</scr</script>ipt>", "<p <img src=x onerror=alert(1)>>", "a < b y c > d", "<p/onmouseover=alert(1)>x"]) {
    const limpio = limpiarHtml(t);
    const etiquetas = [...limpio.matchAll(/<\/?([^>]*)>/g)].map((m) => m[1]);
    for (const e of etiquetas) assert.match(e, /^(p|ul|ol|li|strong|em|h3|h4|br|blockquote)$/, `${t} -> ${limpio}`);
  }
});

test("los titulos quedan sin codigos ni restos", () => {
  assert.equal(limpiarTitulo("#147104 - Senior Java Software Engineer (Spring, AWS)"), "Senior Java Software Engineer (Spring, AWS)");
  assert.equal(limpiarTitulo("1053 - Backend Engineer"), "Backend Engineer");
  assert.equal(limpiarTitulo("V108C  Personal Injury Case Manager VII"), "Personal Injury Case Manager VII");
  assert.equal(limpiarTitulo("[LATAM] Real Estate Cold Caller"), "Real Estate Cold Caller");
  assert.equal(limpiarTitulo("Real Estate Support Specialist (Remote"), "Real Estate Support Specialist");
  assert.equal(limpiarTitulo("Diseñador UX - Remoto"), "Diseñador UX");
  assert.equal(limpiarTitulo("3D Artist"), "3D Artist");
  assert.equal(limpiarTitulo("D365 Senior Consultant"), "D365 Senior Consultant");
  assert.equal(limpiarTitulo("Salesforce Developer - Large Data Volume and "), "Salesforce Developer - Large Data Volume");
});

test("detecta el idioma del aviso", () => {
  assert.equal(detectarIdioma("Buscamos una persona con experiencia en ventas para nuestro equipo. Conocimientos en CRM y años de trabajo con los clientes."), "es");
  assert.equal(detectarIdioma("We are looking for a person to join our team. You will work with the client and you will own the process."), "en");
  assert.equal(detectarIdioma("Buscamos uma pessoa com experiência para nossa equipe. Você não precisa de inglês, mas são vagas com contrato."), "pt");
});

test("convierte sueldos a dolares por mes", () => {
  assert.deepEqual([sueldoDe(24000, 36000, "USD", "annual", tasas).usd_mes_min, sueldoDe(24000, 36000, "USD", "annual", tasas).usd_mes_max], [2000, 3000]);
  assert.equal(sueldoDe(10, null, "USD", "hourly", tasas).usd_mes_min, 1733);
  assert.equal(sueldoDe(8000000, null, "COP", "monthly", tasas).usd_mes_min, 2000);
  assert.equal(sueldoDe(3000, 2000, "USD", "monthly", tasas).sueldo_min, 2000, "ordena minimo y maximo");
  assert.equal(sueldoDe(5, 5, "USD", "annual", tasas).usd_mes_min, null, "descarta valores imposibles");
});

test("corrige los periodos equivocados de la fuente", () => {
  const de = (min: number, max: number, periodo: string, texto = "", moneda = "USD") => {
    const s = sueldoDe(min, max, moneda, periodo, tasas, texto);
    return [s.sueldo_periodo, s.usd_mes_min, s.usd_mes_max];
  };
  assert.deepEqual(de(1600, 1600, "annual"), ["mes", 1600, 1600], "US$1.600 al ano es el sueldo del mes");
  assert.deepEqual(de(4000, 5000, "annual"), [null, null, null], "ambiguo: no se inventa");
  assert.deepEqual(de(24000, 36000, "annual"), ["ano", 2000, 3000]);
  assert.deepEqual(de(1220, 1320, "weekly", "Compensation Range: $1,220 to $1,320"), [null, null, null]);
  assert.equal(de(315, 320, "weekly", "USD $315 per week")[0], "semana");
  assert.deepEqual(de(60000, 72000, "monthly"), ["ano", 5000, 6000]);
  assert.deepEqual(de(6000000, 6000000, "annual", "", "COP"), ["mes", 1500, 1500]);
  assert.equal(sueldoDe(null, null, "USD", "annual", tasas).sueldo_moneda, null);
});

test("ubica las areas", () => {
  assert.deepEqual(areasDe(["Developer"], "x", []), ["desarrollo"]);
  assert.deepEqual(areasDe([], "SAT Tutor – Verbal and Math", []), ["educacion"]);
  assert.deepEqual(areasDe([], "Asistente de Compras", []), ["administracion"]);
  assert.deepEqual(areasDe([], "Paid Ads Specialist", []), ["marketing"]);
  assert.deepEqual(areasDe([], "Zzz", []), ["otras"]);
});

test("no entran trabajos de plataformas para adultos, y no se confunde con textos normales", () => {
  assert.equal(esAdulto("Fan Chat Specialist (18+)", ""), true);
  assert.equal(esAdulto("Community Manager", "Experience managing OnlyFans accounts"), true);
  assert.equal(esAdulto("Recruiter", "Must be 18+ years old and an adult with a valid ID"), false);
});

test("Himalayas: arma la fila completa y conserva el enlace de postulacion sin cambios", () => {
  const f = desdeHimalayas(oferta(), tasas)!;
  assert.equal(f.url_postular, "https://himalayas.app/companies/acme/jobs/designer-1?utm_source=api");
  assert.deepEqual([f.paises, f.mundial, f.areas, f.niveles, f.tipo], [["CO", "MX"], false, ["diseno"], ["senior"], "tiempo-completo"]);
  assert.deepEqual([f.idioma, f.pide_ingles, f.usd_mes_min], ["en", true, 2000]);
});

test("Himalayas: descarta lo que no aplica", () => {
  assert.equal(desdeHimalayas(oferta({ locationRestrictions: ["Germany"] }), tasas), null, "no acepta ningun pais de la pagina");
  assert.equal(desdeHimalayas(oferta({ applicationLink: "https://otra.com/x" }), tasas), null, "enlace de otro sitio");
  assert.equal(desdeHimalayas(oferta({ applicationLink: "javascript:alert(1)" }), tasas), null);
  assert.equal(desdeHimalayas(oferta({ locationRestrictions: [] }), tasas)!.mundial, true);
  assert.equal(desdeHimalayas(oferta({ companyLogo: 'https://x"onerror="1' }), tasas)!.logo_url, null);
});

test("Jobicy: entiende LATAM y Anywhere", () => {
  const j = { id: 1, url: "https://jobicy.com/jobs/1-x", jobTitle: "Support &#8211; Agent", companyName: "A &amp; B", jobGeo: "LATAM,  Canada", jobType: ["Full-Time"], jobIndustry: ["Technical Support"], jobLevelSlugs: ["senior"], jobDescription: "<p>Hola</p>", pubDate: "2026-12-22T11:33:05+00:00", salaryMin: 1000, salaryMax: 2000, salaryCurrency: "USD", salaryPeriod: "monthly" };
  const f = desdeJobicy(j, tasas)!;
  assert.ok(f.paises.includes("CO") && f.paises.includes("CA") && !f.mundial);
  assert.deepEqual([f.titulo, f.empresa, f.areas], ["Support – Agent", "A & B", ["atencion-al-cliente"]]);
  assert.equal(desdeJobicy({ ...j, jobGeo: "Anywhere" }, tasas)!.mundial, true);
  assert.equal(desdeJobicy({ ...j, jobGeo: "Brazil" }, tasas), null);
});

test("los slugs quedan limpios", () => assert.equal(aSlug("  Diseño & Año — 2.0 "), "diseno-ano-2-0"));

test("solo entran ofertas que de verdad son remotas", () => {
  assert.equal(confirmaRemoto(["MX"], false, "Boilerman", "Operate the boilers of the plant."), false);
  assert.equal(confirmaRemoto(["MX"], false, "Analista", "Modalidad: Home Office"), true);
  assert.equal(confirmaRemoto(["MX"], false, "Technician", "Install virtual machines on site"), false);
  assert.equal(confirmaRemoto(["PE"], false, "Asesor", "Trabaja desde tu casa con sueldo fijo"), true);
  assert.equal(confirmaRemoto(["CO", "MX"], false, "Designer", "We design things"), true, "si acepta varios paises es remota");
  assert.equal(desdeHimalayas(oferta({ locationRestrictions: ["Mexico"] }), tasas), null);
});

test("los titulos cortados o en mayusculas quedan legibles", () => {
  assert.equal(limpiarTitulo("Con o sin experiencia trabaja en casa 6 o 8 hrs sueldo fijo+bonos+comisiones ili"), "Con o sin experiencia trabaja en casa 6 o 8 hrs sueldo fijo+bonos+comisiones…");
  assert.equal(limpiarTitulo("CONSULTOR SAP ABAP"), "Consultor SAP ABAP");
  assert.equal(limpiarTitulo("TESORERO DE EMPRESA (contador)"), "TESORERO DE EMPRESA (contador)");
  assert.equal(limpiarTitulo("QA"), "QA");
});
