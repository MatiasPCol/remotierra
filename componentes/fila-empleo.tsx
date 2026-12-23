import Link from "next/link";
import type { Tarjeta } from "@/lib/consultas";
import { BotonGuardar } from "./boton-guardar";
import { Chulo } from "./iconos";
import { LogoEmpresa } from "./logo-empresa";

export function FilaEmpleo({ e }: { e: Tarjeta }) {
  return (
    <li className="fila relative grid grid-cols-[2.75rem_1fr_2.75rem] gap-x-3.5 border-t border-linea px-4 py-4 first:border-t-0 hover:bg-fondo sm:px-5 md:grid-cols-[2.75rem_1fr_18.5rem_2.75rem] md:grid-rows-[auto_1fr] md:gap-x-5">
      <LogoEmpresa url={e.logo} nombre={e.empresa} />
      <div className="min-w-0">
        <h3 className="text-[1.05rem] leading-snug font-bold" style={{ fontStretch: "104%", letterSpacing: "-0.005em" }}>
          {/* El enlace cubre toda la fila, menos los botones. */}
          <Link href={e.ruta} className="wrap-anywhere after:absolute after:inset-0 hover:underline">{e.titulo}</Link>
        </h3>
        <p className="mt-0.5 text-tinta-2">{[e.empresa, ...e.detalles].join(" · ")}</p>
      </div>
      <p className="col-span-3 row-start-2 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 md:col-span-1 md:col-start-2 md:mt-1.5">
        <span className="flex items-start gap-1.5 font-semibold text-monte"><Chulo width={16} height={16} className="mt-1 shrink-0" />{e.acepta}</span>
        {e.sinIngles && <span className="rounded bg-sol-suave px-2 text-sm font-semibold">No menciona inglés</span>}
      </p>
      <div className="col-span-3 row-start-3 mt-2 flex flex-wrap items-baseline gap-x-2.5 md:col-span-1 md:col-start-3 md:row-span-2 md:row-start-1 md:mt-0 md:block md:text-right">
        {e.sueldo ? <p className="font-bold">{e.sueldo}</p> : <p className="text-sm text-tinta-2">No publica el sueldo</p>}
        {e.sueldoLocal && <p className="text-sm text-tinta-2">{e.sueldoLocal}</p>}
        <p className="text-sm text-tinta-2">{e.cuando[0].toUpperCase() + e.cuando.slice(1)}</p>
      </div>
      <div className="relative z-10 col-start-3 row-start-1 -mt-1.5 -mr-2 md:col-start-4">
        <BotonGuardar id={e.id} titulo={e.titulo} />
      </div>
    </li>
  );
}

export function ListaEmpleos({ empleos, atenuada = false }: { empleos: Tarjeta[]; atenuada?: boolean }) {
  return (
    <ul className={`overflow-hidden rounded-lg border border-linea bg-panel ${atenuada ? "opacity-50" : ""}`} aria-busy={atenuada}>
      {empleos.map((e) => <FilaEmpleo key={e.id} e={e} />)}
    </ul>
  );
}
