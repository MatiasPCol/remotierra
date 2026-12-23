import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { NOMBRE } from "./sitio";

export const MEDIDAS = { width: 1200, height: 630 };

// Se leen una sola vez al arrancar, así las imágenes quedan hechas desde la publicación.
const [angosta, media, ancha, texto] = await Promise.all(
  ["angosta", "media", "ancha", "texto"].map((nombre) => readFile(join(process.cwd(), `assets/archivo-${nombre}.ttf`))),
);

type Renglon = { texto: string; letra: "angosta" | "media" | "ancha"; alto: number };

/** Imagen que sale cuando alguien comparte un enlace por WhatsApp o redes. */
export async function imagenCompartir(renglones: Renglon[], pie: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffc629", color: "#13201a", padding: "48px 60px 44px" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {renglones.map((r) => (
            <div key={r.texto} style={{ fontFamily: r.letra, fontSize: r.alto, lineHeight: 0.9, letterSpacing: "-0.02em", textTransform: "uppercase", whiteSpace: "nowrap" }}>{r.texto}</div>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: "texto", fontSize: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: "ancha", fontSize: 38 }}>
            <svg viewBox="0 0 32 32" width="62" height="62">
              <rect width="32" height="32" rx="7" fill="#13201a" />
              <circle cx="16" cy="17" r="8" fill="#ffc629" />
              <path d="M0 20.5c5-3.4 10-3.4 16-.6s11 2.6 16-.4V25a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7z" fill="#2f9e72" />
            </svg>
            {NOMBRE}
          </div>
          <div>{pie}</div>
        </div>
      </div>
    ),
    {
      ...MEDIDAS,
      fonts: [
        { name: "angosta", data: angosta },
        { name: "media", data: media },
        { name: "ancha", data: ancha },
        { name: "texto", data: texto },
      ],
    },
  );
}
