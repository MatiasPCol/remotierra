"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ESTADOS, type Estado } from "@/lib/catalogo";
import type { Alerta, Guardado } from "@/lib/lista";
import { marcarQueTieneLista, pedirApi, recargarLista } from "./estado-cliente";
import { Equis } from "./iconos";
import { LogoEmpresa } from "./logo-empresa";

type Datos = { empleos: Guardado[]; alertas: Alerta[] };
const ORDEN: Estado[] = ["oferta", "entrevista", "postulado", "guardado", "descartado"];

/** Si la dirección trae la clave de una lista (después del #), la abre en este navegador. */
async function abrirDesdeEnlace(): Promise<string> {
  const clave = location.hash.slice(1);
  if (clave.length < 20) return "";
  history.replaceState(null, "", location.pathname);
  try {
    await pedirApi("/api/mi-lista/enlace", "PUT", { clave });
    return "Listo: esta lista ya se abre también en este dispositivo.";
  } catch (e) {
    return (e as Error).message;
  }
}

export function MiLista() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [aviso, setAviso] = useState("");
  const [fallo, setFallo] = useState(false);
  const [enlace, setEnlace] = useState("");

  const cargar = useCallback(async () => {
    const mensaje = await abrirDesdeEnlace();
    try {
      const d = await pedirApi<Datos>("/api/mi-lista", "GET");
      setDatos(d);
      setFallo(false);
      if (mensaje) setAviso(mensaje);
      if (d.empleos.length || d.alertas.length) marcarQueTieneLista(true);
      void recargarLista();
    } catch {
      setFallo(true);
    }
  }, []);

  useEffect(() => {
    // Se carga aparte porque depende de la cookie de cada persona, no de la página.
    const t = setTimeout(cargar, 0);
    return () => clearTimeout(t);
  }, [cargar]);

  /** Cambia la pantalla de una vez y, si la base no lo guarda, vuelve a mostrar lo que hay de verdad. */
  async function cambiar(nuevos: Datos, guardar: () => Promise<unknown>) {
    setAviso("");
    setDatos(nuevos);
    try {
      await guardar();
      void recargarLista();
    } catch (e) {
      setAviso((e as Error).message);
      void cargar();
    }
  }

  if (fallo) {
    return (
      <div className="mt-8 rounded-lg border border-linea bg-panel p-8 text-center">
        <p className="font-bold">No pudimos abrir tu lista.</p>
        <button type="button" className="boton boton-suave mt-4" onClick={cargar}>Intentar de nuevo</button>
      </div>
    );
  }
  if (!datos) return <p className="mt-8 text-tinta-2" role="status">Abriendo tu lista…</p>;

  const { empleos, alertas } = datos;
  if (!empleos.length && !alertas.length) {
    return (
      <div className="mt-8 rounded-lg border border-linea bg-panel p-8">
        {aviso && <p role="status" className="mb-4 rounded-md bg-monte-suave px-4 py-2.5">{aviso}</p>}
        <p className="text-lg font-bold">Todavía no has guardado nada.</p>
        <p className="mt-1 max-w-[36rem] text-tinta-2">
          Toca el marcador de una oferta para guardarla aquí. Después puedes anotar en qué va cada postulación.
        </p>
        <Link href="/trabajos-remotos" className="boton boton-fuerte mt-5">Buscar trabajos</Link>
      </div>
    );
  }

  const cambiarEmpleo = (id: number, cambios: Partial<Pick<Guardado, "estado" | "nota">>) =>
    cambiar({ ...datos, empleos: empleos.map((e) => (e.id === id ? { ...e, ...cambios } : e)) }, () => pedirApi("/api/mi-lista", "PUT", { empleo: id, ...cambios }));

  async function copiarEnlace() {
    try {
      const { clave } = await pedirApi<{ clave: string }>("/api/mi-lista/enlace", "POST");
      const url = `${location.origin}/mi-lista#${clave}`;
      setEnlace(url);
      await navigator.clipboard.writeText(url);
      setAviso("Enlace copiado. Ábrelo en tu otro dispositivo. No lo compartas: quien lo tenga puede ver y cambiar tu lista.");
    } catch {
      setAviso("Copia el enlace de abajo y ábrelo en tu otro dispositivo. No lo compartas.");
    }
  }

  async function borrarTodo() {
    if (!confirm("¿Borrar tu lista completa? No se puede recuperar.")) return;
    try {
      await pedirApi("/api/mi-lista", "DELETE", { todo: true });
      marcarQueTieneLista(false);
      setEnlace("");
      setAviso("Tu lista se borró.");
      setDatos({ empleos: [], alertas: [] });
    } catch (e) {
      setAviso((e as Error).message);
    }
  }

  return (
    <>
      <p role="status" className={aviso ? "mt-6 rounded-md bg-monte-suave px-4 py-2.5" : "sr-only"}>{aviso}</p>

      {alertas.length > 0 && (
        <section aria-labelledby="busquedas" className="mt-8">
          <h2 id="busquedas" className="text-xl">Búsquedas guardadas</h2>
          <ul className="mt-3 rounded-lg border border-linea bg-panel">
            {alertas.map((a) => (
              <li key={a.id} className="flex items-center gap-3 border-t border-linea py-2 pr-2 pl-4 first:border-t-0">
                <Link href={a.ruta} onClick={() => void pedirApi("/api/alertas", "PATCH", { id: a.id }).catch(() => {})} className="min-w-0 grow py-1.5 font-semibold hover:underline">
                  {a.nombre}
                </Link>
                <span className={a.nuevos ? "shrink-0 rounded bg-sol px-2 font-bold text-carbon" : "shrink-0 text-tinta-2"}>
                  {a.nuevos ? `${a.nuevos} ${a.nuevos === 1 ? "nueva" : "nuevas"}` : "Sin novedades"}
                </span>
                <button type="button" aria-label={`Borrar búsqueda: ${a.nombre}`} className="grid size-11 shrink-0 place-items-center rounded-md text-tinta-2 hover:bg-fondo"
                  onClick={() => cambiar({ ...datos, alertas: alertas.filter((x) => x.id !== a.id) }, () => pedirApi("/api/alertas", "DELETE", { id: a.id }))}>
                  <Equis />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ORDEN.filter((estado) => empleos.some((e) => e.estado === estado)).map((estado) => (
        <section key={estado} aria-labelledby={`e-${estado}`} className="mt-8">
          <h2 id={`e-${estado}`} className="text-xl">
            {ESTADOS[estado]} <span className="font-normal text-tinta-2">{empleos.filter((e) => e.estado === estado).length}</span>
          </h2>
          <ul className="mt-3 rounded-lg border border-linea bg-panel">
            {empleos.filter((e) => e.estado === estado).map((e) => (
              <li key={e.id} className="grid grid-cols-[2.75rem_1fr] gap-x-3.5 gap-y-3 border-t border-linea p-4 first:border-t-0 md:grid-cols-[2.75rem_1fr_19rem]">
                <LogoEmpresa url={e.logo} nombre={e.empresa} />
                <div className="min-w-0">
                  <h3 className="text-[1.05rem] leading-snug"><Link href={e.ruta} className="wrap-anywhere hover:underline">{e.titulo}</Link></h3>
                  <p className="text-tinta-2">{e.empresa}{e.sueldo && ` · ${e.sueldo}`}</p>
                  {e.cerrado ? (
                    <p className="font-semibold text-rojo">Esta oferta ya cerró</p>
                  ) : (
                    <p><a href={e.postular} target="_blank" rel="noopener" className="enlace">Ir a la oferta original</a></p>
                  )}
                </div>
                <div className="col-span-2 grid content-start gap-2 md:col-span-1">
                  <div className="flex gap-2">
                    <label className="grow">
                      <span className="sr-only">En qué va: {e.titulo}</span>
                      <select className="campo" value={e.estado} onChange={(ev) => cambiarEmpleo(e.id, { estado: ev.target.value as Estado })}>
                        {Object.entries(ESTADOS).map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
                      </select>
                    </label>
                    <button type="button" aria-label={`Quitar de mi lista: ${e.titulo}`} className="grid size-11 shrink-0 place-items-center rounded-md text-tinta-2 hover:bg-fondo"
                      onClick={() => cambiar({ ...datos, empleos: empleos.filter((x) => x.id !== e.id) }, () => pedirApi("/api/mi-lista", "DELETE", { empleo: e.id }))}>
                      <Equis />
                    </button>
                  </div>
                  <label>
                    <span className="sr-only">Nota sobre {e.titulo}</span>
                    <textarea
                      rows={2}
                      maxLength={1000}
                      defaultValue={e.nota}
                      placeholder="Nota: contacto, fecha de entrevista…"
                      className="campo h-auto! resize-y py-2"
                      onBlur={(ev) => {
                        const nota = ev.target.value.trim();
                        if (nota !== e.nota) void cambiarEmpleo(e.id, { nota });
                      }}
                    />
                  </label>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section aria-labelledby="llevar" className="mt-12 border-t border-linea pt-6">
        <h2 id="llevar" className="text-xl">Tu lista es privada</h2>
        <p className="mt-2 max-w-[42rem] text-tinta-2">
          No tiene correo ni contraseña: se abre solo en este navegador. Si borras las cookies la pierdes, así que copia tu enlace
          privado para abrirla en otro dispositivo o para no perderla.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={copiarEnlace} className="boton boton-suave">Copiar mi enlace privado</button>
          <button type="button" onClick={borrarTodo} className="boton text-rojo hover:underline">Borrar mi lista</button>
        </div>
        {enlace && <input readOnly aria-label="Tu enlace privado" value={enlace} onFocus={(e) => e.target.select()} className="campo mt-3 max-w-[42rem]" />}
      </section>
    </>
  );
}
