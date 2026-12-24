import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACTION_WORDS } from "@/components/home/actionWords";
import { HEADLINE_KWH } from "./headline";
import { words } from "./i18n";
import { MODELED, gapBasis, modeledLine } from "./modeledWords";

describe("the yearly gap always says what it was modeled for", () => {
  it("says it plainly, with the usage the gap was priced at", () => {
    expect(MODELED.en(HEADLINE_KWH, true)).toBe("modeled for a home averaging 1,100 kWh a month");
    expect(MODELED.es(HEADLINE_KWH, true)).toBe("estimado para un hogar que promedia 1,100 kWh al mes");
    expect(modeledLine("en", 2000, true)).toBe("Modeled for a home averaging 2,000 kWh a month");
  });
  it("home headline and wall use that phrase in both languages and areas", () => {
    for (const lang of ["en", "es"] as const) for (const [area, city] of [["houston", "Houston"], ["dallas", "Dallas–Fort Worth"]] as const) {
      const sub = ACTION_WORDS[lang].headSub(HEADLINE_KWH, city);
      expect(sub).toContain(MODELED[lang](HEADLINE_KWH, true));
      expect(sub).toContain(city);
      const line = words(lang, area).atUsage(HEADLINE_KWH, true, false);
      expect(line.startsWith(modeledLine(lang, HEADLINE_KWH, true))).toBe(true);
      expect(line).toContain(city);
      expect(words(lang, area).shareGap("$1", MODELED[lang](900, true))).toContain(`(${MODELED[lang](900, true)})`);
    }
  });
  it("never says 'averaging' for a flat year, or 'modeled' for the visitor's own 12 months", () => {
    for (const lang of ["en", "es"] as const) {
      const w = words(lang, "houston");
      expect(w.atUsage(1100, false, false)).not.toMatch(/averaging|promedia|seasons|temporadas/);
      expect(w.atUsage(1100, true, true)).not.toMatch(/modeled|estimado/i);
      expect(gapBasis(lang, 1100, true, true)).toBeNull();
      expect(gapBasis(lang, 1100, true, false)).toBe(MODELED[lang](1100, true));
      expect(w.shareGap("$1", null)).not.toMatch(/modeled|estimado|\(/i);
    }
  });
  it("the wall and /demo take the line from here (the cards: card/words.test.ts)", () => {
    const src = (f: string) => readFileSync(f, "utf8");
    expect(src("src/components/Wall.tsx")).toMatch(/w\.atUsage\(kwh, seasons, mine\)[\s\S]*<span className="num tracking-tight">\{money\(gap\)\}/);
    expect(src("src/components/Wall.tsx")).toContain("gapBasis(lang, kwh, seasons, mine)");
    expect(src("src/components/Demo.tsx")).toContain("atUsage(d.kwh, true, false)");
  });
});
