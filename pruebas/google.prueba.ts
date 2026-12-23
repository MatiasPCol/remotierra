// Revisa la versión final como la ve Google: sin JavaScript, solo el HTML. Correr con: npm run test:google
import { test } from "node:test";
import assert from "node:assert/strict";

const SITIO = process.env.SITIO ?? "http://localhost:3100";
const pedir = async (ruta: string, encabezados: Record<string, string> = {}) => {
  const r = await fetch(SITIO + ruta, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", ...encabezados } });
  return { estado: r.status, encabezados: r.headers, html: await r.text() };
};
const uno = (html: string, r: RegExp) => html.match(r)?.[1];
const titulo = (html: string) => uno(html, /<title>([^<]*)<\/title>/);
const descripcion = (html: string) => uno(html, /<meta name="description" content="([^"]*)"/);
const canonica = (html: string) => uno(html, /<link rel="canonical" href="([^"]*)"/);
const robots = (html: string) => uno(html, /<meta name="robots" content="([^"]*)"/);
const sinScripts = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, "");

test("la portada le dice a Google cómo se llama la página", async () => {
  const { estado, html } = await pedir("/");
  assert.equal(estado, 200);
  assert.match(titulo(html)!, /^Remotierra: trabajos remotos/);
  assert.equal(robots(html), undefined, "sin bloqueo");
  assert.match(html, /<html lang="es"/);
  const datos = JSON.parse(uno(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/)!);
  assert.equal(datos["@graph"][0].name, "Remotierra");
  assert.equal((html.match(/<h1/g) ?? []).length, 1, "un solo título principal");
  assert.match(sinScripts(html), /Acepta Colombia/, "las ofertas vienen en el HTML");
});

test("cada país y área tiene título, descripción y dirección propias, con las ofertas en el HTML", async () => {
  const vistos = new Set<string>();
  for (const ruta of ["/trabajos-remotos/colombia", "/trabajos-remotos/mexico", "/trabajos-remotos/colombia/diseno", "/trabajos-remotos/peru/ventas"]) {
    const { estado, html } = await pedir(ruta);
    assert.equal(estado, 200, ruta);
    assert.ok(canonica(html)!.endsWith(ruta), `${ruta} -> ${canonica(html)}`);
    assert.ok(titulo(html)!.length <= 70, titulo(html));
    assert.ok(descripcion(html)!.length > 60 && descripcion(html)!.length <= 200, `${descripcion(html)!.length}: ${descripcion(html)}`);
    assert.equal(robots(html), undefined, ruta);
    assert.ok((sinScripts(html).match(/href="\/empleo\//g) ?? []).length >= 10, `${ruta} trae ofertas sin JavaScript`);
    vistos.add(titulo(html)!).add(descripcion(html)!);
    assert.doesNotMatch(html, /JobPosting/, "Himalayas pide no mandar sus ofertas a Google Jobs");
  }
  assert.equal(vistos.size, 8, "nada repetido");
});

test("el mapa del sitio solo lleva páginas que funcionan y se pueden mostrar", async () => {
  const { html, encabezados } = await pedir("/sitemap.xml");
  assert.match(encabezados.get("content-type")!, /xml/);
  const rutas = [...html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  assert.ok(rutas.length > 300, `${rutas.length} direcciones`);
  assert.equal(new Set(rutas).size, rutas.length, "sin repetidas");
  assert.ok(!rutas.some((r) => r.startsWith("/empleo/") || r.startsWith("/mi-lista") || r.startsWith("/api")));
  const muestra = rutas.filter((_, i) => i % Math.ceil(rutas.length / 60) === 0);
  const malas: string[] = [];
  await Promise.all(muestra.map(async (r) => {
    const p = await pedir(r);
    if (p.estado !== 200 || robots(p.html)?.includes("noindex")) malas.push(`${r} ${p.estado} ${robots(p.html) ?? ""}`);
  }));
  assert.deepEqual(malas, []);
});

test("robots.txt deja pasar a Google y protege lo privado", async () => {
  const { html } = await pedir("/robots.txt");
  assert.match(html, /Allow: \/\n/);
  assert.match(html, /Disallow: \/api\//);
  assert.match(html, /Disallow: \/mi-lista/);
  assert.match(html, /Sitemap: .*\/sitemap\.xml/);
});

test("las ofertas sueltas y la lista no se indexan, y lo que no existe da error", async () => {
  const { html } = await pedir("/trabajos-remotos/colombia");
  const oferta = sinScripts(html).match(/href="(\/empleo\/[^"]+)"/)![1];
  const detalle = await pedir(oferta);
  assert.equal(detalle.estado, 200);
  assert.match(robots(detalle.html)!, /noindex/);
  assert.match(detalle.html, /rel="noopener"[^>]*>[^<]*(Postularme|Ver) en|https:\/\/himalayas\.app|https:\/\/jobicy\.com/);
  assert.match(robots((await pedir("/mi-lista")).html)!, /noindex/);
  for (const r of ["/no-existe", "/trabajos-remotos/narnia", "/trabajos-remotos/colombia/magia", "/empleo/nada-999999999", "/empresa/no-existe-esta"]) {
    const p = await pedir(r);
    assert.ok(p.estado === 404 || /noindex/.test(p.html), `${r}: ${p.estado}`);
  }
});

test("las imágenes para compartir y los íconos existen", async () => {
  for (const r of ["/opengraph-image", "/trabajos-remotos/colombia/opengraph-image", "/logo.png", "/icono-192.png", "/apple-icon.png", "/icon.svg", "/manifest.webmanifest"]) {
    const f = await fetch(SITIO + r);
    assert.equal(f.status, 200, r);
    assert.ok((await f.arrayBuffer()).byteLength > 100, r);
  }
});

test("los encabezados de seguridad están puestos", async () => {
  const { encabezados } = await pedir("/");
  assert.match(encabezados.get("content-security-policy")!, /frame-ancestors 'none'/);
  assert.doesNotMatch(encabezados.get("content-security-policy")!, /unsafe-eval/);
  assert.equal(encabezados.get("x-content-type-options"), "nosniff");
  assert.equal(encabezados.get("x-powered-by"), null);
});
