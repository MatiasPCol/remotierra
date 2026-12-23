import Link from "next/link";
import { NOMBRE } from "@/lib/sitio";
import { ContadorLista } from "./contador-lista";
import { Sello } from "./iconos";

export function Encabezado({ sobreSol = false }: { sobreSol?: boolean }) {
  return (
    <header className={sobreSol ? "bg-sol text-carbon" : "border-b border-linea bg-panel"}>
      <div className="ancho flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 text-[1.35rem] font-extrabold tracking-tight" style={{ fontStretch: "118%" }}>
          <Sello />
          {NOMBRE}
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-5 font-semibold sm:gap-7">
          <Link href="/trabajos-remotos" className="hidden hover:underline sm:block">Trabajos</Link>
          <Link href="/como-funciona" className="hidden hover:underline sm:block">Cómo funciona</Link>
          <Link href="/mi-lista" className="flex items-center gap-2 hover:underline">Mi lista<ContadorLista /></Link>
        </nav>
      </div>
    </header>
  );
}
