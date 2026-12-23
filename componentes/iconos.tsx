import type { SVGProps } from "react";

const base = (props: SVGProps<SVGSVGElement>) => ({
  viewBox: "0 0 20 20",
  width: 18,
  height: 18,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
  ...props,
});

export const Chulo = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)} strokeWidth={2.4}><path d="m4 10.5 4 4 8-9" /></svg>
);
export const Equis = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)} strokeWidth={2.2}><path d="m5 5 10 10M15 5 5 15" /></svg>
);
export const Lupa = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="8.8" cy="8.8" r="5.3" /><path d="m13 13 4 4" /></svg>
);
export const Marcador = ({ lleno, ...p }: SVGProps<SVGSVGElement> & { lleno?: boolean }) => (
  <svg {...base(p)} fill={lleno ? "currentColor" : "none"}><path d="M5 3.5h10v13l-5-3.6-5 3.6z" /></svg>
);
export const Salir = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><path d="M8 4H4v12h12v-4M11 3.5h5.5V9M16 4l-7 7" /></svg>
);
export const Reloj = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}><circle cx="10" cy="10" r="7" /><path d="M10 6v4.3l2.8 1.7" /></svg>
);

/** El sol saliendo detrás de la tierra. */
export const Sello = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 32 32" width={30} height={30} aria-hidden focusable={false} {...p}>
    <rect width="32" height="32" rx="7" fill="#13201a" />
    <circle cx="16" cy="17" r="8" fill="#ffc629" />
    <path d="M0 20.5c5-3.4 10-3.4 16-.6s11 2.6 16-.4V25a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7z" fill="#2f9e72" />
  </svg>
);
