import { Encabezado } from "./encabezado";
import { Pie } from "./pie";

/** Encabezado, contenido y pie: lo que comparten todas las páginas menos la portada. */
export function Marco({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Encabezado />
      <main className="ancho grow pt-6 sm:pt-8">{children}</main>
      <Pie />
    </>
  );
}
