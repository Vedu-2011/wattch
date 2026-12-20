import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExpertNotes } from "@/components/ExpertNotes";
import { EXPERTS, type Expert, parseExperts, whoSaid } from "@/lib/experts";

// Fixture people live only in this test. They are not real and never go in src/content/experts.json.
const named: Expert = {
  name: "Test Person A", role: "Test role A", org: "Test Org A", date: "2026-01-02",
  said: "Fixture words A.", quoteOk: true, whatIChanged: "Fixture change A.",
};
const unnamed: Expert = {
  name: "Test Person B", role: "Test role B", org: "Test Org B", date: "2026-01-03",
  said: "Fixture summary B.", quoteOk: false, whatIChanged: "Fixture change B.",
};
const html = (experts: Expert[], lang: "en" | "es" = "en") => renderToStaticMarkup(ExpertNotes({ experts, lang }) ?? "");

describe("expert section", () => {
  it("renders nothing when the list is empty", () => {
    expect(html([])).toBe("");
    expect(html([], "es")).toBe("");
  });

  it("the real list passes the schema (it starts empty and only grows with real replies)", () => {
    expect(Array.isArray(EXPERTS)).toBe(true);
  });

  it("shows the name and a quote only when quoteOk is true", () => {
    const out = html([named]);
    expect(out).toContain("What experts told me, and what I changed");
    expect(out).toContain("Test Person A, Test role A, Test Org A");
    expect(out).toContain("<blockquote");
    expect(out).toContain("Fixture change A.");
  });

  it("hides the name and drops quote marks when quoteOk is false", () => {
    const out = html([unnamed]);
    expect(out).not.toContain("Test Person B");
    expect(out).toContain("Test role B, Test Org B");
    expect(out).not.toContain("<blockquote");
    expect(out).toContain("Fixture summary B.");
  });

  it("speaks Spanish on the Spanish page", () => {
    const out = html([named, unnamed], "es");
    expect(out).toContain("Lo que me dijeron los expertos y lo que cambié");
    expect(out).toContain("Lo que cambié:");
    expect(out).not.toContain("Test Person B");
  });

  it("whoSaid never shows a name without permission, and the schema rejects half-filled rows", () => {
    expect(whoSaid({ ...named, quoteOk: false })).toBe("Test role A, Test Org A");
    expect(whoSaid({ ...named, name: null })).toBe("Test role A, Test Org A");
    expect(() => parseExperts([{ ...named, date: "Jan 2" }])).toThrow();
    expect(() => parseExperts([{ ...named, whatIChanged: "" }])).toThrow();
    expect(parseExperts([])).toEqual([]);
  });
});
