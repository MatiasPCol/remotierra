"use client";

import { useSyncExternalStore } from "react";
import { paisDe, paisPorZona, type Estado } from "@/lib/catalogo";

// Dos datos que se comparten entre todas las partes de la página: el país de la persona y lo que tiene guardado.

const PAIS_INICIAL = "colombia";
const CLAVE_PAIS = "rt_pais";
const CLAVE_LISTA = "rt_tiene_lista";

const leerLocal = (clave: string) => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};
const escribirLocal = (clave: string, valor: string | null) => {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch {
    // Con el almacenamiento bloqueado la página sigue funcionando, solo que no recuerda.
  }
};

function crearAlmacen<T>(leer: () => T, alSuscribir?: () => void) {
  const oyentes = new Set<() => void>();
  return {
    leer,
    avisar: () => oyentes.forEach((f) => f()),
    suscribir: (f: () => void) => {
      oyentes.add(f);
      alSuscribir?.();
      return () => void oyentes.delete(f);
    },
  };
}

// País ------------------------------------------------------------------------

let pais: string | undefined;

const almacenPais = crearAlmacen(() => {
  if (!pais) {
    const guardado = paisDe(leerLocal(CLAVE_PAIS));
    pais = (guardado ?? paisPorZona(Intl.DateTimeFormat().resolvedOptions().timeZone))?.slug ?? PAIS_INICIAL;
  }
  return pais;
});

/** País elegido por la persona. Si no ha elegido, se adivina por la zona horaria de su equipo. */
export function usePais(): string {
  return useSyncExternalStore(almacenPais.suscribir, almacenPais.leer, () => PAIS_INICIAL);
}

export function elegirPais(slug: string) {
  if (!paisDe(slug)) return;
  pais = slug;
  escribirLocal(CLAVE_PAIS, slug);
  almacenPais.avisar();
}

// Lista -----------------------------------------------------------------------

type EstadoLista = { guardados: ReadonlyMap<number, Estado>; nuevos: number };

const VACIA: EstadoLista = { guardados: new Map(), nuevos: 0 };
let lista = VACIA;
let pedida = false;

const almacenLista = crearAlmacen(
  () => lista,
  () => {
    // Quien nunca ha guardado nada no hace esperar a la base.
    if (!pedida && leerLocal(CLAVE_LISTA)) void recargarLista();
  },
);

function cambiarLista(nueva: EstadoLista) {
  lista = nueva;
  almacenLista.avisar();
}

export async function recargarLista() {
  pedida = true;
  try {
    const r = await fetch("/api/mi-lista");
    if (!r.ok) return;
    const { empleos, alertas } = (await r.json()) as {
      empleos: { id: number; estado: Estado }[];
      alertas: { nuevos: number }[];
    };
    cambiarLista({
      guardados: new Map(empleos.map((e) => [e.id, e.estado])),
      nuevos: alertas.reduce((suma, a) => suma + a.nuevos, 0),
    });
  } catch {
    pedida = false;
  }
}

export function marcarQueTieneLista(tiene: boolean) {
  escribirLocal(CLAVE_LISTA, tiene ? "1" : null);
  if (!tiene) cambiarLista(VACIA);
}

export function useLista(): EstadoLista {
  return useSyncExternalStore(almacenLista.suscribir, almacenLista.leer, () => VACIA);
}

export async function pedirApi<T>(url: string, metodo: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: metodo,
    headers: cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error ?? "No se pudo completar. Intenta de nuevo.");
  return datos as T;
}

/** Guarda o quita un empleo. La pantalla cambia de una vez y se devuelve si la base no lo pudo guardar. */
export async function alternarGuardado(id: number) {
  const antes = lista;
  const guardados = new Map(antes.guardados);
  const quitar = guardados.has(id);
  if (quitar) guardados.delete(id);
  else guardados.set(id, "guardado");
  cambiarLista({ ...antes, guardados });
  try {
    if (quitar) await pedirApi("/api/mi-lista", "DELETE", { empleo: id });
    else await pedirApi("/api/mi-lista", "PUT", { empleo: id });
    pedida = true;
    escribirLocal(CLAVE_LISTA, "1");
  } catch (e) {
    cambiarLista(antes);
    throw e;
  }
}
