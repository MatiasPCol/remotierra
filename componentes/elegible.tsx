"use client";

import Link from "next/link";
import { PAISES, paisDe } from "@/lib/catalogo";
import { nombreUtc, sueldoEnPais, type DatosSueldo } from "@/lib/formato";
import { elegirPais, usePais } from "./estado-cliente";
import { Chulo, Equis, Reloj, Salir } from "./iconos";

type Props = {
  mundial: boolean;
  paises: string[];
  husos: number[] | null;
  sueldo: DatosSueldo;
  tasas: Record<string, number>;
  /** Diferencia con UTC de cada país, calculada en el servidor. */
  desfases: Record<string, number>;
  /** Enlace de postulación, tal como lo da la fuente. No va si la oferta ya cerró. */
  postular?: { url: string; fuente: string };
};

/** Responde lo que la persona vino a preguntar: ¿me aceptan a mí? */
export function Elegible({ mundial, paises, husos, sueldo, tasas, desfases, postular }: Props) {
  const slug = usePais();
  const pais = paisDe(slug)!;
  const aceptan = mundial || paises.includes(pais.codigo);
  const enMoneda = sueldoEnPais(sueldo, pais, pais.moneda === "USD" ? 1 : tasas[pais.moneda]);
  const miHora = desfases[slug];
  const lejos = husos ? Math.min(...husos.map((h) => Math.abs(h - miHora))) : 0;

  return (
    <div>
      <label className="block">
        <span className="text-sm text-tinta-2">Vivo en</span>
        <select value={slug} onChange={(e) => elegirPais(e.target.value)} className="campo mt-1 font-semibold">
          {PAISES.map((p) => <option key={p.codigo} value={p.slug}>{p.nombre}</option>)}
        </select>
      </label>
      <div aria-live="polite">
        <p className={`mt-3 flex items-start gap-2.5 rounded-md px-3.5 py-3 text-lg leading-snug font-bold ${aceptan ? "bg-monte-suave text-monte" : "bg-fondo text-rojo"}`}>
          {aceptan ? <Chulo className="mt-1 shrink-0" /> : <Equis className="mt-1 shrink-0" />}
          {aceptan ? `Aceptan personas en ${pais.nombre}` : `No aceptan personas en ${pais.nombre}`}
        </p>
        {!aceptan && (
          <p className="mt-2"><Link href={`/trabajos-remotos/${slug}`} className="enlace">Ver los que sí aceptan {pais.nombre}</Link></p>
        )}
        {aceptan && enMoneda && <p className="mt-3">El sueldo es cerca de <strong>{enMoneda}</strong> al cambio de hoy.</p>}
        {aceptan && husos && (
          <p className="mt-3 flex gap-2.5">
            <Reloj className="mt-1 shrink-0 text-tinta-2" />
            <span>
              {lejos === 0
                ? `Tu zona horaria (${nombreUtc(miHora)}) está entre las que piden.`
                : `Piden otra zona horaria: ${pais.nombre} está a ${lejos.toLocaleString("es-CO")} ${lejos === 1 ? "hora" : "horas"} de la más cercana. Pregunta por el horario antes de postularte.`}
            </span>
          </p>
        )}
      </div>
      {postular && (
        <a href={postular.url} target="_blank" rel="noopener" className={`boton mt-5 w-full text-lg ${aceptan ? "boton-fuerte" : "boton-suave"}`}>
          {aceptan ? `Postularme en ${postular.fuente}` : `Ver en ${postular.fuente}`}<Salir />
        </a>
      )}
    </div>
  );
}
