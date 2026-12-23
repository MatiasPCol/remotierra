"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { AREAS, NIVELES, PAISES, TIPOS, paisDe } from "@/lib/catalogo";
import type { Resultado, Tarjeta } from "@/lib/consultas";
import { SUELDOS, aParametros, leerFiltros, rutaDe, type Filtros } from "@/lib/filtros";
import { numero as conPuntos } from "@/lib/formato";
import { elegirPais, marcarQueTieneLista, pedirApi } from "./estado-cliente";
import { ListaEmpleos } from "./fila-empleo";
import { Lupa, Marcador } from "./iconos";

// Los filtros viven en la dirección (?q=...&sin_ingles=1), así cada búsqueda se puede compartir y el botón "atrás" funciona.
const EVENTO = "rt:direccion";
const suscribirDireccion = (f: () => void) => {
  addEventListener("popstate", f);
  addEventListener(EVENTO, f);
  return () => {
    removeEventListener("popstate", f);
    removeEventListener(EVENTO, f);
  };
};

/** Avisa cuando un enlace de la página cambia los filtros. Va aparte para que las ofertas sigan viniendo en el HTML. */
function VigilaDireccion() {
  const parametros = useSearchParams().toString();
  useEffect(() => {
    dispatchEvent(new Event(EVENTO));
  }, [parametros]);
  return null;
}

type Props = { inicial: Resultado; pais?: string; area?: string };

export function Explorador({ inicial, pais, area }: Props) {
  const router = useRouter();
  const numero = (n: number) => conPuntos(n, paisDe(pais)?.local);
  const busqueda = useSyncExternalStore(suscribirDireccion, () => location.search, () => "");
  const filtros = useMemo<Filtros>(
    () => ({ ...leerFiltros(new URLSearchParams(busqueda)), ...(pais && { pais }), ...(area && { area }) }),
    [busqueda, pais, area],
  );
  const clave = aParametros(filtros).toString();
  const esInicial = clave === aParametros({ pais, area }).toString();

  const [traido, setTraido] = useState<{ clave: string; datos: Resultado } | null>(null);
  const [fallo, setFallo] = useState<{ clave: string; mensaje: string } | null>(null);
  const [mas, setMas] = useState<{ clave: string; empleos: Tarjeta[]; pagina: number } | null>(null);
  const [trayendoMas, setTrayendoMas] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    if (pais) elegirPais(pais);
  }, [pais]);

  useEffect(() => {
    if (esInicial) return;
    const control = new AbortController();
    fetch(`/api/empleos?${clave}`, { signal: control.signal })
      .then(async (r) => {
        const datos = await r.json();
        if (!r.ok) throw new Error(datos.error);
        setTraido({ clave, datos });
      })
      .catch((e: Error) => {
        if (!control.signal.aborted) setFallo({ clave, mensaje: e.message || "No pudimos buscar." });
      });
    return () => control.abort();
  }, [clave, esInicial]);

  const datos = esInicial ? inicial : traido?.clave === clave ? traido.datos : null;
  const conFallo = !datos && fallo?.clave === clave;
  const mostrado = datos ?? traido?.datos ?? inicial;
  const extras = mas?.clave === clave ? mas : { empleos: [], pagina: 1 };
  const hayFiltros = clave !== aParametros({ pais, area }).toString();

  function cambiar(cambios: Partial<Filtros>) {
    setAviso("");
    const nuevos = { ...filtros, ...cambios };
    const ruta = rutaDe(nuevos);
    if (nuevos.pais !== pais || nuevos.area !== area) {
      if (nuevos.pais || !nuevos.area) return router.push(ruta);
    }
    history.pushState(null, "", ruta);
    dispatchEvent(new Event(EVENTO));
  }

  function buscar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    cambiar({ q: String(new FormData(e.currentTarget).get("q") ?? "").trim() || undefined });
  }

  async function verMas() {
    setTrayendoMas(true);
    setAviso("");
    try {
      const pagina = extras.pagina + 1;
      const r = await pedirApi<Resultado>(`/api/empleos?${clave}${clave ? "&" : ""}pagina=${pagina}`, "GET");
      const vistos = new Set([...mostrado.empleos, ...extras.empleos].map((e) => e.id));
      setMas({ clave, pagina, empleos: [...extras.empleos, ...r.empleos.filter((e) => !vistos.has(e.id))] });
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setTrayendoMas(false);
    }
  }

  async function guardarBusqueda() {
    try {
      await pedirApi("/api/alertas", "POST", { filtros });
      marcarQueTieneLista(true);
      setAviso("Búsqueda guardada. En “Mi lista” verás cuántas ofertas nuevas llegan.");
    } catch (e) {
      setAviso((e as Error).message);
    }
  }

  return (
    <section aria-label="Ofertas">
      <Suspense fallback={null}><VigilaDireccion /></Suspense>
      <form onSubmit={buscar} role="search" className="grid gap-3 rounded-lg border border-linea bg-panel p-4 sm:p-5">
        <div className="flex gap-2">
          <label className="relative grow">
            <span className="sr-only">Cargo, empresa o habilidad</span>
            <Lupa className="absolute top-1/2 left-3 -translate-y-1/2 text-tinta-2" />
            <input
              key={filtros.q ?? ""}
              name="q"
              type="search"
              defaultValue={filtros.q ?? ""}
              maxLength={100}
              enterKeyHint="search"
              placeholder="Cargo o empresa"
              className="campo pl-10!"
            />
          </label>
          <button className="boton boton-fuerte">Buscar</button>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-5">
          {!pais && (
            <Opciones etiqueta="País" valor="" alCambiar={(v) => cambiar({ pais: v })} vacio="País"
              opciones={PAISES.map((p) => [p.slug, p.nombre])} />
          )}
          <Opciones etiqueta="Área" valor={filtros.area} alCambiar={(v) => cambiar({ area: v })} vacio="Área"
            opciones={AREAS.map((a) => [a.slug, a.nombre])} />
          <Opciones etiqueta="Experiencia" valor={filtros.nivel} alCambiar={(v) => cambiar({ nivel: v })} vacio="Experiencia"
            opciones={Object.entries(NIVELES)} />
          <Opciones etiqueta="Jornada" valor={filtros.tipo} alCambiar={(v) => cambiar({ tipo: v })} vacio="Jornada"
            opciones={Object.entries(TIPOS).filter(([t]) => t !== "otro")} />
          <Opciones etiqueta="Sueldo al mes" valor={filtros.sueldo?.toString()} vacio="Sueldo"
            alCambiar={(v) => cambiar({ sueldo: v ? Number(v) : undefined })}
            opciones={SUELDOS.map((s) => [String(s), `Desde US$${numero(s)}`])} />
          <Opciones etiqueta="Orden" valor={filtros.orden === "sueldo" ? "sueldo" : ""} vacio={filtros.q ? "Más parecidas" : "Más recientes"} clase={pais ? "col-span-2 md:col-span-1" : ""}
            alCambiar={(v) => cambiar({ orden: v === "sueldo" ? "sueldo" : undefined })} opciones={[["sueldo", "Mejor pagadas"]]} />
        </div>
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 font-semibold">
          <input
            type="checkbox"
            checked={filtros.sin_ingles === "1"}
            onChange={(e) => cambiar({ sin_ingles: e.target.checked ? "1" : undefined })}
            className="size-5 accent-monte"
          />
          Solo avisos en español que no mencionan inglés
        </label>
      </form>

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p aria-live="polite" className="text-lg font-bold">
          {conFallo ? "" : !datos ? "Buscando…" : `${numero(datos.total)} ${datos.total === 1 ? "oferta" : "ofertas"}`}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {hayFiltros && (
            <button type="button" className="enlace min-h-11 font-semibold" onClick={() => cambiar({ q: undefined, nivel: undefined, tipo: undefined, sueldo: undefined, sin_ingles: undefined, orden: undefined, ...(area ? {} : { area: undefined }) })}>
              Quitar filtros
            </button>
          )}
          <button type="button" onClick={guardarBusqueda} className="enlace flex min-h-11 items-center gap-1.5 font-semibold">
            <Marcador />Guardar búsqueda
          </button>
        </div>
      </div>
      <p role="status" className={aviso ? "mb-3 rounded-md bg-monte-suave px-4 py-2.5" : "sr-only"}>{aviso}</p>

      {conFallo ? (
        <div className="rounded-lg border border-linea bg-panel p-8 text-center">
          <p className="font-bold">No pudimos buscar en este momento.</p>
          <p className="mt-1 text-tinta-2">{fallo!.mensaje}</p>
          <button type="button" className="boton boton-suave mt-4" onClick={() => location.reload()}>Intentar de nuevo</button>
        </div>
      ) : mostrado.empleos.length === 0 && datos ? (
        <div className="rounded-lg border border-linea bg-panel p-8 text-center">
          <p className="font-bold">No hay ofertas con esos filtros.</p>
          <p className="mt-1 text-tinta-2">Prueba con una palabra más corta o quita algún filtro. Llegan ofertas nuevas todos los días.</p>
        </div>
      ) : (
        <ListaEmpleos empleos={[...mostrado.empleos, ...extras.empleos]} atenuada={!datos} />
      )}

      {datos && extras.pagina < datos.paginas && (
        <div className="mt-5 text-center">
          <button type="button" onClick={verMas} disabled={trayendoMas} className="boton boton-suave min-w-56 disabled:opacity-60">
            {trayendoMas ? "Trayendo más…" : "Ver más ofertas"}
          </button>
        </div>
      )}
    </section>
  );
}

function Opciones(p: {
  etiqueta: string;
  valor?: string;
  vacio: string;
  opciones: [string, string][];
  clase?: string;
  alCambiar: (valor: string | undefined) => void;
}) {
  return (
    <label className={`min-w-0 ${p.clase ?? ""}`}>
      <span className="sr-only">{p.etiqueta}</span>
      <select className="campo" value={p.valor ?? ""} onChange={(e) => p.alCambiar(e.target.value || undefined)}>
        <option value="">{p.vacio}</option>
        {p.opciones.map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
      </select>
    </label>
  );
}
