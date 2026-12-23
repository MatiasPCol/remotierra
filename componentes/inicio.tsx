"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AREAS, PAISES, paisDe } from "@/lib/catalogo";
import type { Resultado, Tarjeta } from "@/lib/consultas";
import { rutaDe } from "@/lib/filtros";
import { numero } from "@/lib/formato";
import { elegirPais, usePais } from "./estado-cliente";
import { ListaEmpleos } from "./fila-empleo";
import { Sueldos, filasDeSueldo } from "./sueldos";

/** Por país y área: total, sin inglés, con sueldo y los tres cortes de sueldo. */
export type Conteos = Record<string, Record<string, [number, number, number, number, number, number]>>;

export function FormularioInicio({ conteos }: { conteos: Conteos }) {
  const router = useRouter();
  const pais = usePais();
  const [area, setArea] = useState("");
  const [sinIngles, setSinIngles] = useState(false);
  const cuenta = conteos[pais]?.[area || "todas"]?.[sinIngles ? 1 : 0] ?? 0;

  function enviar(e: FormEvent) {
    e.preventDefault();
    router.push(rutaDe({ pais, area: area || undefined, sin_ingles: sinIngles ? "1" : undefined }));
  }

  return (
    <form onSubmit={enviar} className="rounded-lg bg-carbon p-6 text-white sm:p-8">
      <label className="block">
        <span className="font-semibold">Vivo en</span>
        <select value={pais} onChange={(e) => elegirPais(e.target.value)} className="campo mt-1.5 h-13! text-lg! font-bold">
          {PAISES.map((p) => <option key={p.codigo} value={p.slug}>{p.nombre}</option>)}
        </select>
      </label>
      <label className="mt-4 block">
        <span className="font-semibold">Busco trabajo de</span>
        <select value={area} onChange={(e) => setArea(e.target.value)} className="campo mt-1.5 h-13! text-lg! font-bold">
          <option value="">Cualquier área</option>
          {AREAS.map((a) => <option key={a.slug} value={a.slug}>{a.nombre}</option>)}
        </select>
      </label>
      <label className="mt-3 flex min-h-11 w-fit cursor-pointer items-center gap-2.5">
        <input type="checkbox" checked={sinIngles} onChange={(e) => setSinIngles(e.target.checked)} className="size-5 accent-sol" />
        En español y sin mencionar inglés
      </label>
      <button className="boton boton-fuerte mt-4 min-h-13 w-full text-lg" aria-live="polite">
        {cuenta ? `Ver ${numero(cuenta, paisDe(pais)?.local)} ${cuenta === 1 ? "trabajo" : "trabajos"}` : "Ver trabajos"}
      </button>
    </form>
  );
}

export function RecientesPais({ inicial, conteos }: { inicial: Tarjeta[]; conteos: Conteos }) {
  const pais = usePais();
  const datosPais = paisDe(pais)!;
  const [traido, setTraido] = useState<{ pais: string; empleos: Tarjeta[] } | null>(null);
  const esInicial = pais === "colombia";

  useEffect(() => {
    if (esInicial) return;
    const control = new AbortController();
    fetch(`/api/empleos?pais=${pais}`, { signal: control.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("sin datos"))))
      .then((d: Resultado) => {
        // Máximo dos por empresa, para que haya variedad.
        const vistas: Record<string, number> = {};
        const empleos = d.empleos.filter((e) => (vistas[e.empresa] = (vistas[e.empresa] ?? 0) + 1) <= 2).slice(0, 8);
        setTraido({ pais, empleos });
      })
      .catch(() => {});
    return () => control.abort();
  }, [pais, esInicial]);

  const listos = esInicial || traido?.pais === pais;
  const empleos = esInicial ? inicial : (traido?.empleos ?? inicial);
  const filas = filasDeSueldo(
    Object.entries(conteos[pais] ?? {}).map(([area, [, , con_sueldo, usd_p25, usd_p50, usd_p75]]) => ({ area, con_sueldo, usd_p25, usd_p50, usd_p75 })),
  );

  return (
    <>
      <section aria-labelledby="ultimas" className="mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="ultimas" className="text-2xl">Lo último para {datosPais.nombre}</h2>
          <Link href={`/trabajos-remotos/${pais}`} className="enlace font-semibold">
            Ver los {numero(conteos[pais]?.todas?.[0] ?? 0, datosPais.local)}
          </Link>
        </div>
        <div className="mt-4"><ListaEmpleos empleos={empleos} atenuada={!listos} /></div>
      </section>
      <Sueldos filas={filas} total={conteos[pais]?.todas?.[2] ?? 0} pais={datosPais} />
    </>
  );
}
