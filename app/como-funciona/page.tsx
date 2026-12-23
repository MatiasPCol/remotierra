import type { Metadata } from "next";
import Link from "next/link";
import { Marco } from "@/componentes/marco";
import { Migas } from "@/componentes/migas";
import { estadoDatos } from "@/lib/consultas";
import { numero } from "@/lib/formato";
import { NOMBRE } from "@/lib/sitio";

export const metadata: Metadata = {
  title: "Cómo funciona",
  description: `De dónde salen las ofertas de ${NOMBRE}, cómo sabemos que aceptan tu país, qué dejamos por fuera y cómo calculamos el sueldo en tu moneda.`,
  alternates: { canonical: "/como-funciona" },
};

export default async function Pagina() {
  const { empleos, empresas } = await estadoDatos();
  return (
    <Marco>
      <Migas pasos={[{ nombre: "Inicio", ruta: "/" }, { nombre: "Cómo funciona", ruta: "/como-funciona" }]} />
      <article className="prosa mt-4 max-w-[44rem]">
        <h1 className="text-[2rem] sm:text-[2.6rem]">Cómo funciona</h1>
        <p className="text-lg text-tinta-2">
          Muchos trabajos remotos solo reciben gente de ciertos países, y uno se entera después de llenar todo el formulario.
          {" "}{NOMBRE} hace esa revisión antes. Hoy tenemos {numero(empleos)} ofertas de {numero(empresas)} empresas.
        </p>

        <h2>De dónde salen las ofertas</h2>
        <p>
          De <a className="enlace" href="https://himalayas.app">Himalayas</a> y <a className="enlace" href="https://jobicy.com">Jobicy</a>,
          dos portales de trabajo remoto que comparten sus ofertas. Las buscamos varias veces al día y quitamos las que vencen o cierran.
          No somos la empresa que contrata: para postularte vas a la publicación original.
        </p>

        <h2>Cómo sabemos si te aceptan</h2>
        <p>
          Cada oferta trae la lista de países de donde la empresa recibe personas. Mostramos las que incluyen al menos uno de los 19
          países de habla hispana de Latinoamérica, o las que aceptan a cualquiera. Las empresas a veces cambian esas condiciones:
          confírmalo cuando te respondan.
        </p>

        <h2>Qué dejamos por fuera</h2>
        <ul>
          <li>Ofertas de un solo país cuyo aviso no dice que el trabajo sea remoto. Casi siempre son presenciales mal marcadas.</li>
          <li>Tareas sueltas para entrenar inteligencia artificial, como etiquetar datos o mandar fotos.</li>
          <li>Trabajos para plataformas de contenido adulto.</li>
          <li>La misma oferta repetida en los dos portales.</li>
        </ul>

        <h2>Cómo calculamos el sueldo</h2>
        <p>
          Mostramos la cifra que publica la empresa. Si es anual, la dividimos en doce. Para pasarla a tu moneda usamos el cambio oficial
          del día, así que es aproximada: el banco o la plataforma que te pague puede darte otro cambio y cobrar comisión. En Venezuela y
          Cuba dejamos los dólares, porque el cambio oficial no refleja lo que recibes.
        </p>
        <p>Los sueldos por área salen solo de las ofertas que publican el valor, que son cerca de una de cada cuatro.</p>

        <h2>El filtro de inglés</h2>
        <p>
          Lo hace un programa que lee el aviso: revisa que esté escrito en español y que no nombre el inglés. Puede fallar. Lee el aviso
          completo antes de postularte.
        </p>

        <h2>Cuídate de las estafas</h2>
        <ul>
          <li>Nadie serio te cobra por postularte, por un curso obligatorio ni por enviarte un computador.</li>
          <li>No mandes fotos de tu cédula, claves ni datos del banco antes de firmar un contrato.</li>
          <li>Desconfía si solo te escriben por WhatsApp o Telegram y nunca hay una entrevista.</li>
        </ul>
        <p><Link href="/trabajos-remotos" className="boton boton-fuerte mt-4">Buscar trabajos</Link></p>
      </article>
    </Marco>
  );
}
