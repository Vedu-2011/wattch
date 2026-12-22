/**
 * The ONE way Wattch says how many plans it read and checked — header, home, /how, meta text and share card all use
 * this, so the numbers and the words can never drift apart. The numbers come from the data files (labelCounts in
 * src/lib/plans/data.ts); nothing here is typed by hand.
 *
 * Full:  "172 Houston plans listed · 157 checked against their own label · 15 not verified (13 could not be read, 2 did not match)"
 * Short: "157 of 172 checked"
 */
import type { Lang } from "./i18n";

export type LabelCounts = { total: number; verified: number; unread: number; mismatch: number };

/** Plans whose label couldn't be read or didn't add up (never ranked). Not the same as "every plan left out of the
 * ranking": verified variable-rate and prepaid plans are left out too (see rankable in src/lib/rank.ts). */
export const notVerified = (c: LabelCounts) => c.unread + c.mismatch;

const num = (x: number, lang: Lang) => x.toLocaleString(lang === "es" ? "es-US" : "en-US");

export const COUNT_WORDS = {
  en: {
    listed: (city: string) => `${city} plans listed`,
    checked: "checked against their own label",
    notVerified: (unread: string, mismatch: string) => `not verified (${unread} could not be read, ${mismatch} did not match)`,
    short: (v: string, total: string) => `${v} of ${total} checked`,
  },
  es: {
    listed: (city: string) => `planes de ${city} en el sitio del estado`,
    checked: "revisados contra su propia etiqueta",
    notVerified: (unread: string, mismatch: string) =>
      `sin verificar (${unread} no se ${unread === "1" ? "pudo" : "pudieron"} leer, ${mismatch} no ${mismatch === "1" ? "cuadró" : "cuadraron"})`,
    short: (v: string, total: string) => `${v} de ${total} revisados`,
  },
} as const;

/** The three parts as [number, words] pairs, for places that set the number bigger (home page list). */
export function countParts(c: LabelCounts, city: string, lang: Lang): [string, string][] {
  const w = COUNT_WORDS[lang];
  return [
    [num(c.total, lang), w.listed(city)],
    [num(c.verified, lang), w.checked],
    [num(notVerified(c), lang), w.notVerified(num(c.unread, lang), num(c.mismatch, lang))],
  ];
}

/** "172 Houston plans listed · 157 checked against their own label · 15 not verified (13 could not be read, 2 did not match)" */
export const countLine = (c: LabelCounts, city: string, lang: Lang) =>
  countParts(c, city, lang).map(([n, words]) => `${n} ${words}`).join(" · ");

/** "157 of 172 checked" — where space is tight (header badge, share card). */
export const countShort = (c: LabelCounts, lang: Lang) => COUNT_WORDS[lang].short(num(c.verified, lang), num(c.total, lang));

/** Both areas, short, for page descriptions that serve both: "Houston and Dallas–Fort Worth: 157 of 172 checked, 152 of 170 checked." */
export const countBoth = (houston: LabelCounts, dallas: LabelCounts, lang: Lang) =>
  `Houston ${lang === "es" ? "y" : "and"} Dallas–Fort Worth: ${countShort(houston, lang)}, ${countShort(dallas, lang)}.`;
