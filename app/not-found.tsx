import Link from "next/link";
import { Marco } from "@/componentes/marco";

export default function NoEncontrada() {
  return (
    <Marco>
      <h1 className="text-[2rem] sm:text-[2.6rem]">No encontramos esa página</h1>
      <p className="mt-3 max-w-[36rem] text-lg text-tinta-2">Puede que la oferta ya haya cerrado o que la dirección tenga un error.</p>
      <Link href="/trabajos-remotos" className="boton boton-fuerte mt-6">Buscar trabajos</Link>
    </Marco>
  );
}
