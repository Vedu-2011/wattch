import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExpertNotes, langHref } from "@/components/ExpertNotes";
import { EXPERTS, type Expert, parseExperts, whoSaid } from "@/lib/experts";

// Fixture people live only in this test. They are not real and never go in src/content/experts.json.
const named: Expert = {
  name: "Test Person A", role: "Test role A", roleEs: "Rol de prueba A", org: "Test Org A", date: "2026-01-02",
  said: ["Fixture words A."], saidEs: ["Palabras de prueba A."], quoteOk: true,
  changes: [{ en: "Fixture change A.", es: "Cambio de prueba A.", link: { href: "/wall#meter", en: "See A", es: "Ver A" } }],
};
const unnamed: Expert = {
  name: "Test Person B", role: "Test role B", roleEs: "Rol de prueba B", org: "Test Org B", date: "2026-01-03",
  said: ["Fixture summary B."], saidEs: ["Resumen de prueba B."], quoteOk: false,
  changes: [{ en: "Fixture change B.", es: "Cambio de prueba B." }],
};
const html = (experts: Expert[], lang: "en" | "es" = "en") => renderToStaticMarkup(ExpertNotes({ experts, lang }) ?? "");
/** React escapes quote marks in text; read the page as a person would. */
const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

// Prof. Baldick's exact words (email of Dec 20 2026; written permission to quote, Dec 20 12:37 PM PT). Never edit.
const BALDICK = [
  "I do not think the 1000kWh is a real threshold. In any case, monthly consumption varies over the year as your example shows.",
  "I am not an expert on retail tariff design and analysis, but have used comparison websites as a \"consumer.\" As you suggest, they can be very misleading!",
  "From my own experience, the most useful thing would be to take my actual historical consumption (eg with hourly or finer scale consumption data) from the most recent year or two and check the total annual cost.",
];

describe("expert section", () => {
  it("renders nothing when the list is empty", () => {
    expect(html([])).toBe("");
    expect(html([], "es")).toBe("");
  });

  it("shows the name and a quote only when quoteOk is true", () => {
    const out = html([named]);
    expect(out).toContain("What experts told me, and what I changed");
    expect(out).toContain("Test Person A, Test role A, Test Org A");
    expect(out).toContain("<blockquote");
    expect(out).toContain("Fixture change A.");
    expect(out).toContain('href="/wall#meter"');
  });

  it("hides the name and drops quote marks when quoteOk is false", () => {
    const out = html([unnamed]);
    expect(out).not.toContain("Test Person B");
    expect(out).toContain("Test role B, Test Org B");
    expect(out).not.toContain("<blockquote");
    expect(out).toContain("Fixture summary B.");
  });

  it("speaks Spanish on the Spanish page: quotes stay in English, the translation is marked as mine", () => {
    const out = html([named, unnamed], "es");
    expect(out).toContain("Lo que me dijeron los expertos y lo que cambié");
    expect(out).toContain("Lo que cambié");
    expect(out).toContain("Test Person A, Rol de prueba A, Test Org A");
    expect(out).toContain("“Fixture words A.”");
    expect(out).toContain("Traducción mía:");
    expect(out).toContain("Palabras de prueba A.");
    expect(out).toContain("Cambio de prueba A.");
    expect(out).toContain('href="/wall?lang=es#meter"');
    expect(out).not.toContain("Test Person B");
    expect(out).toContain("Resumen de prueba B.");
  });

  it("whoSaid never shows a name without permission, and the schema rejects half-filled rows", () => {
    expect(whoSaid({ ...named, quoteOk: false })).toBe("Test role A, Test Org A");
    expect(whoSaid({ ...named, name: null })).toBe("Test role A, Test Org A");
    expect(() => parseExperts([{ ...named, date: "Jan 2" }])).toThrow();
    expect(() => parseExperts([{ ...named, changes: [] }])).toThrow();
    expect(() => parseExperts([{ ...named, saidEs: [] }])).toThrow();
    expect(() => parseExperts([{ ...named, said: ["a", "b"], saidEs: ["a"] }])).toThrow();
    expect(parseExperts([])).toEqual([]);
  });

  it("langHref keeps the hash after the language", () => {
    expect(langHref("/wall#meter", "en")).toBe("/wall#meter");
    expect(langHref("/wall#meter", "es")).toBe("/wall?lang=es#meter");
    expect(langHref("/wall?kwh=900", "es")).toBe("/wall?kwh=900&lang=es");
  });
});

describe("the real expert list", () => {
  it("has Prof. Baldick by name (written permission) with his three quotes word for word, and nobody else named", () => {
    const named = EXPERTS.filter((e) => e.name);
    expect(named.map((e) => e.name)).toEqual(["Ross Baldick"]);
    const b = named[0];
    expect(b.quoteOk).toBe(true);
    expect(b.role).toBe("Professor Emeritus, Electrical and Computer Engineering");
    expect(b.org).toBe("UT Austin");
    expect(b.date).toBe("2026-12-20");
    expect(b.said).toEqual(BALDICK);
  });

  it("names nobody but the one expert who agreed to be quoted", () => {
    const others = EXPERTS.filter((e) => e.name !== "Ross Baldick");
    expect(others.filter((e) => e.name)).toEqual([]);
    // no name slipped into the other entries' text either ("Dr. X", "Prof. X")
    expect(JSON.stringify(others)).not.toMatch(/(Dr|Prof|Professor|Mr|Ms|Mrs)\.? [A-Z][a-z]+/);
  });

  it("shows the exact quotes on the English and Spanish pages, plus what I changed with the meter link", () => {
    const en = text(html(EXPERTS));
    const es = text(html(EXPERTS, "es"));
    for (const q of BALDICK) {
      expect(en).toContain(`“${q}”`);
      expect(es).toContain(`“${q}”`);
    }
    expect(en).toContain("Ross Baldick, Professor Emeritus, Electrical and Computer Engineering, UT Austin");
    expect(en).toContain("Smart Meter Texas upload");
    expect(en).toContain("unless you upload meter data");
    expect(html(EXPERTS)).toContain('href="/wall#meter"');
    expect(es).toContain("Traducción mía:");
    expect(es).toContain("Smart Meter Texas");
    expect(html(EXPERTS, "es")).toContain('href="/wall?lang=es#meter"');
  });
});
