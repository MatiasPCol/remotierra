// Nombre del pais en ingles (como lo escriben las fuentes) -> codigo ISO de dos letras.

const ALIAS: Record<string, string> = {
  "usa": "US", "united states of america": "US", "uk": "GB", "uae": "AE", "turkey": "TR", "türkiye": "TR",
  "czech republic": "CZ", "czechia": "CZ", "south korea": "KR", "korea, republic of": "KR", "north korea": "KP",
  "russia": "RU", "russian federation": "RU", "vietnam": "VN", "viet nam": "VN", "hong kong": "HK", "macau": "MO",
  "macao": "MO", "myanmar": "MM", "ivory coast": "CI", "cote d'ivoire": "CI", "côte d'ivoire": "CI", "cape verde": "CV",
  "cabo verde": "CV", "swaziland": "SZ", "eswatini": "SZ", "palestine": "PS", "palestine, state of": "PS",
  "bosnia and herzegovina": "BA", "congo": "CG", "republic of the congo": "CG", "democratic republic of the congo": "CD",
  "congo, the democratic republic of the": "CD", "brunei": "BN", "brunei darussalam": "BN", "laos": "LA",
  "lao people's democratic republic": "LA", "syria": "SY", "syrian arab republic": "SY", "iran": "IR", "tanzania": "TZ",
  "venezuela": "VE", "bolivia": "BO", "moldova": "MD", "micronesia": "FM", "micronesia, federated states of": "FM",
  "antigua and barbuda": "AG", "bonaire, sint eustatius and saba": "BQ", "falkland islands (malvinas)": "FK",
  "saint kitts and nevis": "KN", "saint lucia": "LC", "saint vincent and the grenadines": "VC",
  "south georgia and the south sandwich islands": "GS", "trinidad and tobago": "TT", "turks and caicos islands": "TC",
  "virgin islands, british": "VG", "virgin islands, u.s.": "VI", "saint barthélemy": "BL", "saint martin (french part)": "MF",
  "saint pierre and miquelon": "PM", "sint maarten (dutch part)": "SX", "united states minor outlying islands": "UM",
  "holy see (vatican city state)": "VA", "svalbard and jan mayen": "SJ", "heard island and mcdonald islands": "HM",
  "saint helena, ascension and tristan da cunha": "SH", "sao tome and principe": "ST", "pitcairn": "PN",
  "wallis and futuna": "WF",
};

// Codigos que Intl conoce pero que no son paises actuales.
const NO_SON_PAISES = new Set(["AC", "AN", "BU", "CP", "CQ", "CS", "DD", "DG", "DY", "EA", "EU", "EZ", "FX", "HV", "IC", "NH",
  "NT", "QO", "RH", "SU", "TA", "TP", "UK", "UN", "VD", "XA", "XB", "YD", "YU", "ZR", "ZZ"]);

function construir(): Record<string, string> {
  const nombres = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  const letras = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  const mapa: Record<string, string> = {};
  for (const a of letras) {
    for (const b of letras) {
      const codigo = a + b;
      const nombre = NO_SON_PAISES.has(codigo) ? undefined : nombres.of(codigo);
      if (nombre && nombre !== codigo) mapa[nombre.toLowerCase()] = codigo;
    }
  }
  return { ...mapa, ...ALIAS };
}

const CODIGOS = construir();

/** Nombres que llegaron y no se reconocieron. El importador los anota en su registro. */
export const desconocidos = new Set<string>();

export function codigoDe(nombre: string): string | undefined {
  const codigo = CODIGOS[nombre.trim().toLowerCase()];
  if (!codigo) desconocidos.add(nombre);
  return codigo;
}
