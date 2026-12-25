import { RESULT_KEYS } from "@/lib/params";
import { SITE_URL } from "@/lib/site";

type Sp = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * The share-card URL for a page: every setting that changes the result (usage, own months, flat, autopay, filters,
 * area, language) — the same list the results page forwards — so a shared link previews exactly what the page shows.
 * The card route validates each value itself. `over` fills in what the page knows better (a plan's own area).
 */
export function cardUrl(sp: Sp, over: { area?: "houston" | "dallas"; lang?: "en" | "es" } = {}): string {
  const q = new URLSearchParams();
  for (const k of RESULT_KEYS) { const v = first(sp[k]); if (v !== undefined) q.set(k, v); }
  if (!q.has("kwh")) q.set("kwh", "1100");
  if (over.area === "dallas") q.set("area", "dallas"); else if (over.area === "houston") q.delete("area");
  if (over.lang === "es") q.set("lang", "es");
  return `/api/card?${q}`;
}

/** Pages where ?area=dallas is its own page: the two lists, and Dallas–Fort Worth plans (a bare link to one adds it). */
const isAreaPage = (path: string) => path === "/wall" || path === "/traps" || path.startsWith("/plan/");

/**
 * The page's one lasting address: usage, months and filters are left out. ?lang=es stays, because it is the Spanish
 * page's only address (pointing it at the English page would take it out of Spanish search results). So do the two
 * plans on /compare: without them it is the empty pick screen.
 */
export function canonicalUrl(path: string, sp: Sp = {}): string {
  const q = new URLSearchParams();
  if (isAreaPage(path) && first(sp.area) === "dallas") q.set("area", "dallas");
  if (path === "/compare" && first(sp.a) && first(sp.b)) { q.set("a", first(sp.a)!); q.set("b", first(sp.b)!); }
  if (first(sp.lang) === "es") q.set("lang", "es");
  return `${SITE_URL}${path === "/" ? "" : path}${q.size ? `?${q}` : ""}`;
}

/**
 * The address in the share tags: the lasting one plus every setting that changes the result. Apps may open this address
 * instead of the one that was posted, so the visitor's own numbers have to be in it.
 */
export function sharedUrl(path: string, sp: Sp = {}): string {
  const u = new URL(canonicalUrl(path, sp));
  for (const k of RESULT_KEYS) {
    const v = first(sp[k]);
    if (v === undefined || k === "lang" || (k === "area" && v !== "dallas")) continue; // canonicalUrl already has the language
    u.searchParams.set(k, v);
  }
  if (path === "/remind") for (const k of ["plan", "end"]) { const v = first(sp[k]); if (v) u.searchParams.set(k, v); }
  return u.search ? u.href : canonicalUrl(path, sp);
}

/** hreflang pair: the same page's lasting address in English and in Spanish, so search engines know they belong together. */
export const langPair = (path: string, sp: Sp) => ({
  en: canonicalUrl(path, { ...sp, lang: undefined }),
  es: canonicalUrl(path, { ...sp, lang: "es" }),
});

/**
 * Everything a page's <head> needs: title, description, lasting address, language pair and share preview.
 * `builtAhead`: the page can't see its own ?area= while its <head> is made, so it names no address in the share tags
 * (naming the bare one would turn a shared Dallas home page into the Houston one).
 */
export function pageMeta(path: string, sp: Sp, o: { title: string; description: string; card: string; languages?: { en: string; es: string }; builtAhead?: boolean }) {
  const share = shareMeta(o.card);
  const canonical = canonicalUrl(path, sp);
  const words = { title: o.title, description: o.description };
  return {
    ...words,
    alternates: { canonical, languages: o.languages ?? langPair(path, sp) },
    openGraph: { ...share.openGraph, ...words, ...(o.builtAhead ? {} : { url: sharedUrl(path, sp) }) },
    twitter: { ...share.twitter, ...words },
  };
}

/**
 * openGraph + twitter image fields for a page's metadata. A page that sets openGraph replaces the layout's whole
 * openGraph object, so siteName and type are repeated here.
 */
function shareMeta(card: string) {
  return {
    openGraph: { siteName: "Wattch", type: "website" as const, images: [{ url: card, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" as const, images: [card] },
  };
}
