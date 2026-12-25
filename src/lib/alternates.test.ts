import { describe, expect, it, vi } from "vitest";
import { metadata as homeEn } from "@/app/page";
import { metadata as homeEs } from "@/app/es/page";
import { canonicalUrl, cardUrl, langPair, pageMeta, sharedUrl } from "./alternates";

vi.mock("server-only", () => ({}));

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
  it("a comparison keeps its two plans: without them the page is the empty pick screen", () => {
    expect(canonicalUrl("/compare", { a: "33633", b: "41011", kwh: "900" })).toBe(`${SITE}/compare?a=33633&b=41011`);
    expect(canonicalUrl("/compare", { a: "33633" })).toBe(`${SITE}/compare`);
    expect(langPair("/compare", { a: "1", b: "2" }).es).toBe(`${SITE}/compare?a=1&b=2&lang=es`);
  });
  it("the language pair is the same whichever side you start on", () => {
    const want = { en: `${SITE}/wall?area=dallas`, es: `${SITE}/wall?area=dallas&lang=es` };
    expect(langPair("/wall", { kwh: "900", area: "dallas" })).toEqual(want);
    expect(langPair("/wall", { kwh: "900", lang: "es", area: "dallas" })).toEqual(want);
  });
});

describe("the address in the share tags", () => {
  it("keeps every number the visitor put in, so a shared result opens as the same result", () => {
    const sp = { kwh: "900", m: "1,2,3,4,5,6,7,8,9,10,11,12", t: "0.1", flat: "1", noauto: "1", lock: "1", area: "dallas", lang: "es", a: "1", b: "2" };
    const q = new URL(sharedUrl("/compare", sp)).searchParams;
    for (const [k, v] of Object.entries(sp)) expect(q.get(k), k).toBe(v);
    const m = pageMeta("/wall", { kwh: "900" }, { title: "T", description: "D", card: "/c" });
    expect(m.openGraph.url).toBe(`${SITE}/wall?kwh=900`);
    expect(m.alternates.canonical).toBe(`${SITE}/wall`);
  });
  it("a home page built ahead of time names no address, so a shared ?area=dallas stays Dallas", () => {
    for (const home of [homeEn, homeEs]) {
      expect(home.openGraph).toMatchObject({ siteName: "Wattch" });
      expect(home.openGraph).not.toHaveProperty("url");
    }
  });
  it("leaves out anything that isn't a setting, and is the plain address when there are none", () => {
    expect(sharedUrl("/wall", { utm: "x", area: "houston", lang: "en" })).toBe(`${SITE}/wall`);
    expect(sharedUrl("/")).toBe(SITE);
    expect(sharedUrl("/wall", { end: "2027-01-02" })).toBe(`${SITE}/wall`);
    expect(sharedUrl("/remind", { end: "2027-01-02", plan: "A plan" })).toBe(`${SITE}/remind?plan=A+plan&end=2027-01-02`);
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
    expect(m.alternates.canonical).toBe(`${SITE}/how`);
    expect(m.twitter).toMatchObject({ title: "T", images: ["/api/card?kwh=1100"] });
  });
});
