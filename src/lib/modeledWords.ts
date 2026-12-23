/**
 * The words that sit beside a yearly gap ($372 in Houston at the default usage): it is a model of a year, not somebody's
 * bill. One phrase for the home page, the wall, the share card, the share text and /demo, so they can't drift apart.
 * kwh is always the number the gap was priced with. seasons = false means the same kWh every month, not an average.
 */
const n = (kwh: number) => kwh.toLocaleString("en-US");

export const MODELED = {
  en: (kwh: number, seasons: boolean) => (seasons ? `modeled for a home averaging ${n(kwh)} kWh a month` : `modeled for a home using ${n(kwh)} kWh every month`),
  es: (kwh: number, seasons: boolean) => (seasons ? `estimado para un hogar que promedia ${n(kwh)} kWh al mes` : `estimado para un hogar que usa ${n(kwh)} kWh cada mes`),
} as const;

/** The phrase for a gap, or null when it was priced on the visitor's own 12 months (that isn't a model of a typical home). */
export const gapBasis = (lang: "en" | "es", kwh: number, seasons: boolean, own: boolean) => (own ? null : MODELED[lang](kwh, seasons));

/** The same phrase, at the start of a line. */
export const modeledLine = (lang: "en" | "es", kwh: number, seasons: boolean) => {
  const s = MODELED[lang](kwh, seasons);
  return s[0].toUpperCase() + s.slice(1);
};
