"use client";

import { useState } from "react";
import { alternarGuardado, useLista } from "./estado-cliente";
import { Marcador } from "./iconos";

export function BotonGuardar({ id, titulo, conTexto = false }: { id: number; titulo: string; conTexto?: boolean }) {
  const { guardados } = useLista();
  const [fallo, setFallo] = useState("");
  const guardado = guardados.has(id);

  async function alternar() {
    setFallo("");
    try {
      await alternarGuardado(id);
    } catch (e) {
      setFallo((e as Error).message);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={alternar}
        aria-pressed={guardado}
        aria-label={conTexto ? undefined : `${guardado ? "Quitar de" : "Guardar en"} mi lista: ${titulo}`}
        className={
          conTexto
            ? "boton boton-suave w-full"
            : `grid size-11 place-items-center rounded-md hover:bg-fondo ${guardado ? "text-monte" : "text-tinta-2"}`
        }
      >
        <Marcador lleno={guardado} width={20} height={20} />
        {conTexto && (guardado ? "Guardado en mi lista" : "Guardar en mi lista")}
      </button>
      <span role="alert" className={fallo ? "text-sm text-rojo" : "sr-only"}>{fallo}</span>
    </>
  );
}
