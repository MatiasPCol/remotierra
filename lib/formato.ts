import type { Pais } from "./catalogo";

export type DatosSueldo = {
  sueldo_min: number | null;
  sueldo_max: number | null;
  sueldo_moneda: string | null;
  sueldo_periodo: string | null;
  usd_mes_min: number | null;
  usd_mes_max: number | null;
};

export function aSlug(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/, "");
}

export function rutaEmpleo(e: { id: number; titulo: string; empresa: string }): string {
  return `/empleo/${[aSlug(e.titulo), aSlug(e.empresa), e.id].filter(Boolean).join("-")}`;
}

/** El número al final de la dirección es el que identifica la oferta. */
export function idDeRuta(ruta: string): number | null {
  const id = Number(ruta.match(/(?:^|-)(\d{1,12})$/)?.[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export const numero = (n: number, local = "es-CO") => n.toLocaleString(local, { useGrouping: "always" } as Intl.NumberFormatOptions);

const SIMBOLO: Record<string, string> = { USD: "US$", EUR: "€", GBP: "£" };
const prefijo = (moneda: string) => SIMBOLO[moneda] ?? `${moneda} `;

function cifra(v: number, local: string): string {
  const decimales = v < 100 && !Number.isInteger(v) ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 };
  return v.toLocaleString(local, { ...decimales, useGrouping: "always" } as Intl.NumberFormatOptions);
}

/** Dos cifras con su moneda: "US$1.200 – 1.500", "Desde US$1.200", "Hasta US$1.500". */
export function rango(min: number | null, max: number | null, moneda: string, local: string): string {
  const p = prefijo(moneda);
  if (min !== null && max !== null) {
    const [a, b] = [cifra(min, local), cifra(max, local)];
    return a === b ? `${p}${a}` : `${p}${a} – ${b}`;
  }
  return min !== null ? `Desde ${p}${cifra(min, local)}` : `Hasta ${p}${cifra(max!, local)}`;
}

const POR: Record<string, string> = { hora: "por hora", semana: "por semana", quincena: "por quincena", mes: "al mes", ano: "al mes" };

/** Sueldo como lo publicó la empresa. Los anuales se pasan a mensual, que es como se piensa el sueldo acá. */
export function sueldoPublicado(e: DatosSueldo, local = "es-CO"): string | null {
  if (!e.sueldo_moneda || (e.sueldo_min === null && e.sueldo_max === null)) return null;
  if (!e.sueldo_periodo) return rango(e.sueldo_min, e.sueldo_max, e.sueldo_moneda, local);
  const entre = e.sueldo_periodo === "ano" ? 12 : 1;
  const parte = (v: number | null) => (v === null ? null : entre === 12 ? Math.round(v / 12) : v);
  return `${rango(parte(e.sueldo_min), parte(e.sueldo_max), e.sueldo_moneda, local)} ${POR[e.sueldo_periodo]}`;
}

/** Tres cifras significativas: el cambio varía todos los días y más detalle sería falsa precisión. */
function redondear(v: number): number {
  const paso = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2);
  return Math.round(v / paso) * paso;
}

/** El mismo sueldo en la moneda del país, aproximado y al mes. */
export function sueldoEnPais(e: DatosSueldo, pais: Pais, porDolar: number | undefined, corto = false): string | null {
  if (!porDolar || !e.sueldo_moneda || (e.usd_mes_min === null && e.usd_mes_max === null)) return null;
  if (e.sueldo_moneda === pais.moneda && e.sueldo_periodo !== "hora") return null;
  const local = (v: number | null) => (v === null ? null : redondear(v * porDolar));
  const [min, max] = [local(e.usd_mes_min), local(e.usd_mes_max)];
  const cola = e.sueldo_periodo === "hora" && !corto ? " al mes si es tiempo completo" : " al mes";
  if ((min ?? max)! >= 1_000_000) {
    const m = (v: number | null) => (v === null ? null : v / 1_000_000);
    const texto = (v: number) => v.toLocaleString(pais.local, { maximumFractionDigits: v < 100 ? 1 : 0 });
    const [a, b] = [m(min), m(max)];
    const cifras = a !== null && b !== null && texto(a) !== texto(b) ? `${texto(a)} – ${texto(b)}` : texto((a ?? b)!);
    const antes = a === null ? "hasta " : b === null ? "desde " : "";
    return `${antes}${prefijo(pais.moneda)}${cifras} millones${cola}`;
  }
  const r = rango(min, max, pais.moneda, pais.local);
  return `${r[0].toLowerCase() === "d" || r[0].toLowerCase() === "h" ? r[0].toLowerCase() + r.slice(1) : r}${cola}`;
}

export function haceCuanto(fecha: string, ahora: number): string {
  const horas = Math.floor((ahora - new Date(fecha).getTime()) / 3_600_000);
  if (horas < 1) return "hace un momento";
  if (horas < 24) return horas === 1 ? "hace 1 hora" : `hace ${horas} horas`;
  const dias = Math.floor(horas / 24);
  if (dias === 1) return "ayer";
  if (dias < 31) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? "hace 1 mes" : `hace ${meses} meses`;
}

/** Diferencia actual de una zona horaria con UTC, en horas. */
export function horasUtc(zona: string, cuando: Date): number {
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: zona, timeZoneName: "longOffset" }).formatToParts(cuando);
  const texto = partes.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = texto.match(/GMT([+-])(\d{2}):(\d{2})/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) + Number(m[3]) / 60) : 0;
}

export function nombreUtc(horas: number): string {
  if (horas === 0) return "UTC";
  const abs = Math.abs(horas);
  const minutos = Math.round((abs % 1) * 60);
  return `UTC${horas < 0 ? "−" : "+"}${Math.floor(abs)}${minutos ? `:${String(minutos).padStart(2, "0")}` : ""}`;
}
