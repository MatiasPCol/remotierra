/* eslint-disable @next/next/no-img-element -- los logos vienen de cada fuente, ya en tamaño pequeño */

/** Logo de la empresa, o su inicial si no tiene. */
export function LogoEmpresa({ url, nombre, lado = 44 }: { url: string | null; nombre: string; lado?: number }) {
  const inicial = nombre.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "·";
  return (
    <span
      aria-hidden
      style={{ width: lado, height: lado, fontSize: lado * 0.42 }}
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-md border border-linea bg-monte-suave font-bold text-monte"
    >
      {inicial}
      {url && (
        <img
          src={url}
          alt=""
          width={lado}
          height={lado}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full bg-white object-contain"
        />
      )}
    </span>
  );
}
