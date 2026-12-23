"use client";

import { useEffect } from "react";
import { Marco } from "@/componentes/marco";

export default function ErrorDePagina({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Marco>
      <h1 className="text-[2rem] sm:text-[2.6rem]">Algo falló de nuestro lado</h1>
      <p className="mt-3 max-w-[36rem] text-lg text-tinta-2">No pudimos traer las ofertas. Suele arreglarse en unos segundos.</p>
      <button type="button" onClick={() => retry()} className="boton boton-fuerte mt-6">Intentar de nuevo</button>
    </Marco>
  );
}
