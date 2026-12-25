import { describe, expect, it } from "vitest";
import { canonicalUrl, cardUrl, langPair, pageMeta } from "./alternates";

const SITE = "https://getwattch.vercel.app";

describe("a page's lasting address", () => {
  it("leaves out usage, months and anything else a visitor typed", () => {
    expect(canonicalUrl("/wall", { kwh: "900", m: "1,2,3", t: "0.1", utm: "x" })).toBe(`${SITE}/wall`);
    expect(canonicalUrl("/plan/33633", { kwh: "900", area: "houston" })).toBe(`${SITE}/plan/33633`);
    expect(canonicalUrl("/how", { area: "dallas" })).toBe(`${SITE}/how`);
    expect(canonicalUrl("/")).toBe(SITE);
  });
  it("keeps the Spanish version and the Dallas list, which have no other address", () => {
    expect(canonicalUrl("/how", { lang: "es" })).toBe(`${SITE}/how?lang=es`);
    expect(canonicalUrl("/wall", { area: ["dallas", "x"], lang: "es" })).toBe(`${SITE}/wall?area=dallas&lang=es`);
    expect(canonicalUrl("/wall", { area: "\"><script>" })).toBe(`${SITE}/wall`);
  });
  it("the language pair is the same whichever side you start on", () => {
    const want = { en: `${SITE}/wall?area=dallas`, es: `${SITE}/wall?area=dallas&lang=es` };
    expect(langPair("/wall", { kwh: "900", area: "dallas" })).toEqual(want);
    expect(langPair("/wall", { kwh: "900", lang: "es", area: "dallas" })).toEqual(want);
  });
});

describe("share card per page", () => {
  it("keeps usage, area and language; ignores anything else", () => {
    expect(cardUrl({ kwh: "1500", area: "dallas", lang: "es", a: "1", b: "2" })).toBe("/api/card?kwh=1500&lang=es&area=dallas");
    expect(cardUrl({})).toBe("/api/card?kwh=1100");
    expect(cardUrl({}, { area: "dallas", lang: "es" })).toBe("/api/card?kwh=1100&area=dallas&lang=es");
    // a plan's own area wins over a stray ?area=
    expect(cardUrl({ area: "dallas" }, { area: "houston" })).toBe("/api/card?kwh=1100");
  });
  it("forwards every setting that changes the result (Codex 15), like the results page does", () => {
    const u = new URL(cardUrl({ kwh: "900", flat: "1", noauto: "1", m: "1,2,3,4,5,6,7,8,9,10,11,12", lock: "1", green: "1" }), "http://x");
    for (const k of ["kwh", "flat", "noauto", "m", "lock", "green"]) expect(u.searchParams.has(k), k).toBe(true);
  });
  it("fills in every share tag (a page's openGraph replaces the layout's)", () => {
    const m = pageMeta("/how", {}, { title: "T", description: "D", card: "/api/card?kwh=1100" });
    expect(m.openGraph).toMatchObject({ siteName: "Wattch", type: "website", title: "T", description: "D", url: `${SITE}/how` });
    expect(m.alternates.canonical).toBe(m.openGraph.url);
    expect(m.twitter).toMatchObject({ title: "T", images: ["/api/card?kwh=1100"] });
  });
});
