/**
 * The ONE way Wattch says how many plans it read and checked — header, home, /how, meta text and share card all use
 * this, so the numbers and the words can never drift apart. The numbers come from the data files (labelCounts in
 * src/lib/plans/data.ts); nothing here is typed by hand.
 *
 * Full:  "172 Houston plans listed · 157 checked against their own label · 15 not ranked (13 could not be read, 2 did not match)"
 * Short: "157 of 172 checked"
 */
import type { Lang } from "./i18n";

export type LabelCounts = { total: number; verified: number; unread: number; mismatch: number };

/** Plans left out because their label couldn't be read or didn't add up. */
export const notRanked = (c: LabelCounts) => c.unread + c.mismatch;

const num = (x: number, lang: Lang) => x.toLocaleString(lang === "es" ? "es-US" : "en-US");

export const COUNT_WORDS = {
  en: {
    listed: (city: string) => `${city} plans listed`,
    checked: "checked against their own label",
    notRanked: (unread: string, mismatch: string) => `not ranked (${unread} could not be read, ${mismatch} did not match)`,
    short: (v: string, total: string) => `${v} of ${total} checked`,
  },
  es: {
    listed: (city: string) => `planes de ${city} en el sitio del estado`,
    checked: "revisados contra su propia etiqueta",
    notRanked: (unread: string, mismatch: string) =>
      `fuera de la lista (${unread} no se ${unread === "1" ? "pudo" : "pudieron"} leer, ${mismatch} no ${mismatch === "1" ? "cuadró" : "cuadraron"})`,
    short: (v: string, total: string) => `${v} de ${total} revisados`,
  },
} as const;

/** The three parts as [number, words] pairs, for places that set the number bigger (home page list). */
export function countParts(c: LabelCounts, city: string, lang: Lang): [string, string][] {
  const w = COUNT_WORDS[lang];
  return [
    [num(c.total, lang), w.listed(city)],
    [num(c.verified, lang), w.checked],
    [num(notRanked(c), lang), w.notRanked(num(c.unread, lang), num(c.mismatch, lang))],
  ];
}

/** "172 Houston plans listed · 157 checked against their own label · 15 not ranked (13 could not be read, 2 did not match)" */
export const countLine = (c: LabelCounts, city: string, lang: Lang) =>
  countParts(c, city, lang).map(([n, words]) => `${n} ${words}`).join(" · ");

/** "157 of 172 checked" — where space is tight (header badge, share card). */
export const countShort = (c: LabelCounts, lang: Lang) => COUNT_WORDS[lang].short(num(c.verified, lang), num(c.total, lang));
