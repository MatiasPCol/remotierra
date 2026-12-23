import type { Metadata } from "next";
import { Marco } from "@/componentes/marco";
import { MiLista } from "@/componentes/mi-lista";

export const metadata: Metadata = {
  title: "Mi lista",
  description: "Tus ofertas guardadas y en qué va cada postulación.",
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return (
    <Marco>
      <h1 className="text-[2rem] sm:text-[2.6rem]">Mi lista</h1>
      <p className="mt-2 text-lg text-tinta-2">Las ofertas que guardaste y en qué va cada una.</p>
      <MiLista />
    </Marco>
  );
}
