/** Datos estructurados que Google lee para entender la página. */
export function DatosGoogle({ datos }: { datos: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...datos }).replace(/</g, "\\u003c") }}
    />
  );
}
