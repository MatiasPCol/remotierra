// Prueba la API contra la página prendida y su base de datos. Correr con: npm run test:api
import { after, test } from "node:test";
import assert from "node:assert/strict";

const SITIO = process.env.SITIO ?? "http://localhost:3000";

/** Un navegador de mentira: guarda su propia cookie. */
function navegador() {
  let cookie = "";
  return async (ruta: string, metodo = "GET", cuerpo?: unknown, encabezados: Record<string, string> = {}) => {
    const r = await fetch(SITIO + ruta, {
      method: metodo,
      headers: { ...(cuerpo !== undefined && { "Content-Type": "application/json" }), ...(cookie && { Cookie: cookie }), "Sec-Fetch-Site": "same-origin", ...encabezados },
      body: cuerpo === undefined ? undefined : typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    });
    const nueva = r.headers.getSetCookie().find((c) => c.startsWith("rt_lista="));
    if (nueva) cookie = nueva.split(";")[0].endsWith("=") ? "" : nueva.split(";")[0];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { estado: r.status, encabezados: r.headers, cookieCompleta: nueva, datos: (await r.json().catch(() => null)) as any };
  };
}

const visita = navegador();
const total = async (q: string) => (await visita(`/api/empleos?${q}`)).datos.total as number;

test("la API está conectada a su base y los empleos están frescos", async () => {
  const r = await visita("/api/estado");
  assert.equal(r.estado, 200);
  assert.ok(r.datos.empleos > 1000, `hay ${r.datos.empleos}`);
});

test("cada filtro reduce los resultados y nunca los aumenta", async () => {
  const base = await total("pais=colombia");
  assert.ok(base > 100);
  for (const f of ["area=diseno", "nivel=junior", "tipo=medio-tiempo", "sueldo=3000", "sin_ingles=1", "q=ventas"]) {
    const n = await total(`pais=colombia&${f}`);
    assert.ok(n > 0 && n < base, `${f}: ${n} de ${base}`);
  }
  assert.ok((await total("")) > base, "sin país hay más");
});

test("la búsqueda entiende español y la misma palabra con o sin tilde", async () => {
  assert.equal(await total("q=diseñador"), await total("q=disenador"));
  assert.ok((await total("q=contadora")) > (await total("q=bookkeeper")), "contadora trae también accountant y bookkeeper");
  assert.ok((await total("q=atención al cliente")) > 50);
  assert.equal(await total("q=zzqxw"), 0);
});

test("las páginas no repiten ofertas", async () => {
  const [a, b] = await Promise.all([1, 2].map((p) => visita(`/api/empleos?pais=mexico&pagina=${p}`)));
  const ids = [...a.datos.empleos, ...b.datos.empleos].map((e) => e.id);
  assert.equal(new Set(ids).size, 40);
});

test("con orden por sueldo, las primeras publican sueldo", async () => {
  const r = await visita("/api/empleos?pais=argentina&orden=sueldo");
  assert.ok(r.datos.empleos.every((e: { sueldo: string | null }) => e.sueldo));
});

test("lo mal escrito responde con error claro y no tumba nada", async () => {
  for (const q of ["pais=narnia", "area=magia", "pagina=0", "pagina=101", "pagina=abc", "sueldo=-5", "sueldo=abc", "inventado=1", "sin_ingles=2"]) {
    const r = await visita(`/api/empleos?${q}`);
    assert.equal(r.estado, 400, q);
    assert.ok(r.datos.error, q);
  }
  for (const q of ["' or 1=1 --", "a & | ! ( ) : * <->", "\\", "%00", "'; drop table empleos; --", "🙂", "&&&", "c++", "node.js", "()"]) {
    assert.equal((await visita(`/api/empleos?q=${encodeURIComponent(q)}`)).estado, 200, q);
  }
});

test("un empleo se puede leer por su número y los que no existen dan 404", async () => {
  const uno = (await visita("/api/empleos?pais=colombia")).datos.empleos[0];
  const r = await visita(`/api/empleos/${uno.id}`);
  assert.equal(r.datos.titulo, uno.titulo);
  assert.match(r.datos.url_postular, /^https:\/\/(himalayas\.app|jobicy\.com)\//);
  for (const id of ["999999999", "abc", "-1", "1;drop"]) assert.equal((await visita(`/api/empleos/${encodeURIComponent(id)}`)).estado, 404, id);
});

test("otros sitios no pueden usar la API", async () => {
  const otro = { "Sec-Fetch-Site": "cross-site", Origin: "https://otro-sitio.com" };
  for (let i = 0; i < 2; i++) {
    assert.equal((await visita("/api/empleos?pais=chile")).estado, 200, "la página sí puede");
    assert.equal((await visita("/api/empleos?pais=chile", "GET", undefined, otro)).estado, 403, "aunque ya haya una copia guardada");
  }
  assert.equal((await visita("/api/mi-lista", "PUT", { empleo: 1 }, otro)).estado, 403);
  assert.equal((await visita("/api/mi-lista", "DELETE", { todo: true }, otro)).estado, 403);
  assert.equal((await visita("/api/alertas", "POST", { filtros: {} }, otro)).estado, 403);
});

const ana = navegador();
const anaEnElCelular = navegador();
const beto = navegador();

test("una lista completa: guardar, cambiar, abrir en otro dispositivo y borrar", async () => {
  const [e1, e2] = (await visita("/api/empleos?pais=colombia")).datos.empleos;

  const guardada = await ana("/api/mi-lista", "PUT", { empleo: e1.id });
  assert.equal(guardada.datos.estado, "guardado");
  assert.match(guardada.cookieCompleta!, /HttpOnly/i);
  assert.match(guardada.cookieCompleta!, /SameSite=lax/i);
  await ana("/api/mi-lista", "PUT", { empleo: e2.id });
  await ana("/api/mi-lista", "PUT", { empleo: e1.id, estado: "entrevista" });
  await ana("/api/mi-lista", "PUT", { empleo: e1.id, nota: "  Hablar con <b>Laura</b>  " });
  let lista = (await ana("/api/mi-lista")).datos;
  assert.equal(lista.empleos.length, 2);
  const uno = lista.empleos.find((e: { id: number }) => e.id === e1.id);
  assert.deepEqual([uno.estado, uno.nota], ["entrevista", "Hablar con <b>Laura</b>"], "la nota no borra el estado");

  await ana("/api/alertas", "POST", { filtros: { pais: "colombia", area: "diseno" } });
  await ana("/api/alertas", "POST", { filtros: { area: "diseno", pais: "colombia", orden: "sueldo" } });
  lista = (await ana("/api/mi-lista")).datos;
  assert.equal(lista.alertas.length, 1, "la misma búsqueda no se guarda dos veces");
  assert.deepEqual([lista.alertas[0].nombre, lista.alertas[0].ruta], ["Diseño en Colombia", "/trabajos-remotos/colombia/diseno"]);

  // Beto no ve ni puede tocar lo de Ana
  assert.deepEqual((await beto("/api/mi-lista")).datos, { empleos: [], alertas: [] });
  await beto("/api/mi-lista", "PUT", { empleo: e2.id });
  await beto("/api/alertas", "DELETE", { id: lista.alertas[0].id });
  await beto("/api/mi-lista", "DELETE", { todo: true });
  assert.equal((await ana("/api/mi-lista")).datos.alertas.length, 1);

  // Con el enlace privado, la misma lista en otro dispositivo
  const { clave } = (await ana("/api/mi-lista/enlace", "POST")).datos;
  assert.equal((await anaEnElCelular("/api/mi-lista/enlace", "PUT", { clave: "x".repeat(43) })).estado, 404);
  assert.equal((await anaEnElCelular("/api/mi-lista/enlace", "PUT", { clave })).estado, 200);
  assert.equal((await anaEnElCelular("/api/mi-lista")).datos.empleos.length, 2);

  await ana("/api/mi-lista", "DELETE", { empleo: e2.id });
  assert.equal((await anaEnElCelular("/api/mi-lista")).datos.empleos.length, 1);
  await ana("/api/mi-lista", "DELETE", { todo: true });
  assert.deepEqual((await anaEnElCelular("/api/mi-lista")).datos, { empleos: [], alertas: [] }, "se borró en todas partes");
});

test("la lista rechaza datos que no sirven", async () => {
  for (const cuerpo of [{}, { empleo: "1" }, { empleo: -1 }, { empleo: 1.5 }, { empleo: 1, estado: "inventado" }, { empleo: 1, nota: "x".repeat(1001) }, "no es json"]) {
    assert.equal((await beto("/api/mi-lista", "PUT", cuerpo)).estado, 400, JSON.stringify(cuerpo).slice(0, 50));
  }
  assert.equal((await beto("/api/mi-lista", "PUT", { empleo: 999999999 })).estado, 404);
  assert.equal((await beto("/api/alertas", "POST", { filtros: {} })).estado, 400, "una búsqueda sin filtros no se guarda");
  assert.equal((await beto("/api/alertas", "POST", { filtros: { pais: "narnia" } })).estado, 400);
});

test("adivinar claves de listas se bloquea", async () => {
  const ladron = navegador();
  const ip = { "X-Forwarded-For": `203.0.113.${Math.floor(Math.random() * 250)}` };
  const intentos = await Promise.all(Array.from({ length: 24 }, () => ladron("/api/mi-lista/enlace", "PUT", { clave: "a".repeat(43) }, ip)));
  assert.equal(intentos.filter((r) => r.estado === 429).length, 4, "después de 20 intentos en una hora");
});

after(async () => {
  for (const n of [ana, beto, anaEnElCelular]) await n("/api/mi-lista", "DELETE", { todo: true });
});
