import type { Metadata } from "next";
import Link from "next/link";
import { Marco } from "@/componentes/marco";
import { Migas } from "@/componentes/migas";
import { NOMBRE } from "@/lib/sitio";

export const metadata: Metadata = {
  title: "Privacidad",
  description: `Qué guarda ${NOMBRE} y qué no: sin cuentas, sin correo y sin publicidad que te siga.`,
  alternates: { canonical: "/privacidad" },
};

export default function Pagina() {
  return (
    <Marco>
      <Migas pasos={[{ nombre: "Inicio", ruta: "/" }, { nombre: "Privacidad", ruta: "/privacidad" }]} />
      <article className="prosa mt-4 max-w-[44rem]">
        <h1 className="text-[2rem] sm:text-[2.6rem]">Privacidad</h1>
        <p className="text-lg text-tinta-2">
          Puedes buscar sin darnos ningún dato. No hay cuentas, no pedimos tu correo y no usamos publicidad ni programas que te sigan.
        </p>

        <h2>Si guardas ofertas</h2>
        <p>
          Creamos una lista en nuestra base de datos con las ofertas, las búsquedas y las notas que guardes. No lleva tu nombre. Se abre
          con una clave que queda en una cookie de tu navegador; nosotros solo guardamos una huella de esa clave, que no sirve para abrir
          la lista. No escribas en las notas datos que no quieras guardar aquí.
        </p>
        <p>
          La borras completa cuando quieras desde <Link href="/mi-lista" className="enlace">Mi lista</Link>. Si pasas un año sin usarla,
          se borra sola.
        </p>

        <h2>Lo que queda en tu navegador</h2>
        <ul>
          <li>La cookie con la clave de tu lista, solo si guardas algo.</li>
          <li>El país que escogiste. Si no has escogido, lo adivinamos por la zona horaria de tu equipo, sin mirar tu ubicación.</li>
        </ul>

        <h2>Para evitar abusos</h2>
        <p>
          Cuando guardas o cambias algo, contamos los intentos por conexión con un código que no muestra tu dirección IP. Ese conteo se borra en menos de dos días. La empresa que aloja la página puede registrar las visitas por seguridad, como cualquier sitio web.
        </p>

        <h2>Otros sitios</h2>
        <p>
          Los logos de las empresas se cargan desde los portales donde se publicaron las ofertas. Cuando te postulas, sales de {NOMBRE} y
          aplican las reglas de ese portal y de la empresa.
        </p>
      </article>
    </Marco>
  );
}
