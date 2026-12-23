"use client";

import { useLista } from "./estado-cliente";

export function ContadorLista() {
  const { guardados, nuevos } = useLista();
  if (!guardados.size && !nuevos) return null;
  return (
    <span className="rounded-full bg-carbon px-2 py-0.5 text-sm leading-tight text-white dark:bg-sol dark:text-carbon">
      {guardados.size || nuevos}
      <span className="sr-only">{guardados.size ? " empleos guardados" : " ofertas nuevas"}</span>
    </span>
  );
}
