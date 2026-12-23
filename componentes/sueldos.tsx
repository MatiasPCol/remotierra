import Link from "next/link";
import { areaDe, type Pais } from "@/lib/catalogo";
import { numero as conPuntos } from "@/lib/formato";

export type FilaSueldo = { area: string; con_sueldo: number; usd_p25: number; usd_p50: number; usd_p75: number };

const MINIMO = 10;

/** Deja las áreas que tienen suficientes sueldos publicados para que el número diga algo. */
export function filasDeSueldo(
  filas: { area: string; con_sueldo: number; usd_p25: number | null; usd_p50: number | null; usd_p75: number | null }[],
): FilaSueldo[] {
  return (filas.filter((f) => f.area !== "todas" && f.area !== "otras" && f.con_sueldo >= MINIMO && f.usd_p50 !== null) as FilaSueldo[])
    .sort((a, b) => b.usd_p50 - a.usd_p50);
}

type Props = { filas: FilaSueldo[]; total: number; pais: Pais; resaltar?: string };

/**
 * Sueldos por área: la barra va del 25 % al 75 % de las ofertas y el punto marca la mitad.
 * Todas las cifras están escritas al lado; el dibujo solo ayuda a comparar.
 */
export function Sueldos({ filas, total, pais, resaltar }: Props) {
  if (filas.length < 3) return null;
  const numero = (n: number) => conPuntos(n, pais.local);
  const tope = Math.max(...filas.map((f) => f.usd_p75));
  const paso = [500, 1000, 2000, 3000, 4000, 5000].find((p) => tope / p <= 4) ?? 10000;
  const maximo = Math.ceil(tope / paso) * paso;
  const marcas = Array.from({ length: maximo / paso + 1 }, (_, i) => i * paso);
  const x = (v: number) => `${(v / maximo) * 100}%`;
  const columnas = "grid grid-cols-[1fr_auto] gap-x-4 md:grid-cols-[16.5rem_1fr_4.5rem] md:gap-x-6";

  return (
    <section aria-labelledby="sueldos" className="mt-16">
      <h2 id="sueldos" className="text-2xl">Cuánto pagan al mes los trabajos remotos en {pais.nombre}</h2>
      <p className="mt-2 max-w-[44rem] text-tinta-2">
        En dólares, según {numero(total)} ofertas abiertas que publican el sueldo. El punto es la mitad: la mitad de las ofertas
        paga más y la otra mitad, menos. La barra deja por fuera las más altas y las más bajas.
      </p>
      <div className="mt-5 rounded-lg border border-linea bg-panel px-4 pt-3 pb-1 sm:px-6">
        <div aria-hidden className={`${columnas} text-sm text-tinta-2`}>
          <span className="hidden md:block">Área</span>
          <span className="relative col-span-2 h-6 md:col-span-1">
            {marcas.map((m, i) => (
              <span
                key={m}
                className={`absolute tabular-nums ${i === 0 ? "" : i === marcas.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: x(m) }}
              >
                {numero(m)}
              </span>
            ))}
          </span>
          <span className="hidden text-right md:block">Mitad</span>
        </div>
        <ul>
          {filas.map((f) => (
            <li key={f.area} className={`${columnas} items-center border-t border-linea py-2.5 md:py-0 ${resaltar === f.area ? "-mx-4 bg-sol-suave px-4 sm:-mx-6 sm:px-6" : ""}`}>
              <div className="md:py-2.5">
                <Link href={`/trabajos-remotos/${pais.slug}/${f.area}`} className="font-semibold hover:underline">{areaDe(f.area)!.nombre}</Link>
                <p className="text-sm text-tinta-2">
                  <span className="sr-only">La mayoría paga de </span>US${numero(f.usd_p25)} a {numero(f.usd_p75)}, {f.con_sueldo} ofertas
                </p>
              </div>
              <p className="self-start pt-0.5 text-right font-bold tabular-nums md:order-3 md:self-center md:pt-0">
                <span className="sr-only">La mitad: US$</span>{numero(f.usd_p50)}
              </p>
              <div aria-hidden className="relative col-span-2 mt-1.5 h-6 md:order-2 md:col-span-1 md:mt-0 md:h-full">
                {marcas.map((m) => <span key={m} className="absolute inset-y-0 w-px bg-linea" style={{ left: x(m) }} />)}
                <span
                  className="absolute top-1/2 h-2 -translate-y-1/2 rounded bg-monte"
                  style={{ left: x(f.usd_p25), width: `max(6px, ${((f.usd_p75 - f.usd_p25) / maximo) * 100}%)` }}
                />
                <span
                  className="absolute top-1/2 size-4 -translate-1/2 rounded-full border-2 border-panel bg-sol"
                  style={{ left: x(f.usd_p50) }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
