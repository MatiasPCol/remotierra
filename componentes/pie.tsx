import Link from "next/link";
import { PAISES } from "@/lib/catalogo";
import { LEMA, NOMBRE } from "@/lib/sitio";

export function Pie() {
  return (
    <footer className="mt-20 bg-noche text-[#dfe6dc]">
      <div className="ancho grid gap-10 py-12 md:grid-cols-[1.1fr_2fr]">
        <div>
          <p className="text-xl font-extrabold text-white" style={{ fontStretch: "118%" }}>{NOMBRE}</p>
          <p className="mt-1">{LEMA}.</p>
          <ul className="mt-6 space-y-2">
            <li><Link href="/trabajos-remotos" className="hover:underline">Todos los trabajos</Link></li>
            <li><Link href="/como-funciona" className="hover:underline">Cómo funciona</Link></li>
            <li><Link href="/privacidad" className="hover:underline">Privacidad</Link></li>
          </ul>
        </div>
        <nav aria-label="Trabajos remotos por país">
          <p className="font-bold text-white">Trabajos remotos por país</p>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 xs:grid-cols-3 lg:grid-cols-4">
            {PAISES.map((p) => (
              <li key={p.codigo}><Link href={`/trabajos-remotos/${p.slug}`} className="hover:underline">{p.nombre}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/15">
        <p className="ancho py-5 text-sm text-[#a9b6ac]">
          Ofertas de <a href="https://himalayas.app" className="underline">Himalayas</a> y{" "}
          <a href="https://jobicy.com" className="underline">Jobicy</a>. Tasas de cambio de{" "}
          <a href="https://www.exchangerate-api.com" className="underline">ExchangeRate-API</a>.
        </p>
      </div>
    </footer>
  );
}
