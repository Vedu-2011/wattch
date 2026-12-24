import { describe, expect, it } from "vitest";
import { COMPARE_WORDS } from "@/lib/compareWords";
import { WORDS } from "@/lib/i18n";
import { PLAN_WORDS } from "@/lib/planWords";
import { SWITCH_WORDS } from "@/lib/switchWords";
import { CURRENT_WORDS } from "@/lib/wallToolsWords";

// "1 months", "1 meses" and "0 months" showed on variable plans; terms read like a person wrote them.
describe("month wording", () => {
  for (const W of [PLAN_WORDS, COMPARE_WORDS]) {
    it("plan terms", () => {
      expect([W.en.months(0), W.en.months(1), W.en.months(12)]).toEqual(["month to month", "1 month", "12 months"]);
      expect([W.es.months(0), W.es.months(1), W.es.months(12)]).toEqual(["mes a mes", "1 mes", "12 meses"]);
    });
  }
  it("a month-to-month plan (term 0) never prints a 0-month term; a 1-month plan is singular", () => {
    const lines = (lang: "en" | "es", m: number) => {
      const w = WORDS[lang], s = SWITCH_WORDS[lang], money = "$" + "523";
      return [w.monthPrice(m), w.shortTerm(m, money, money), w.shortTerm(m, null, null), s.sub("A", "9", m), s.c5(m, "X"), s.short(m), s.didIcs("X", m), PLAN_WORDS[lang].months(m), COMPARE_WORDS[lang].months(m)];
    };
    for (const lang of ["en", "es"] as const) {
      for (const l of lines(lang, 0)) {
        expect(l).not.toMatch(/\b0[- ]?(month|mes)/i);
        expect(l).not.toContain("undefined");
      }
      for (const l of lines(lang, 1)) expect(l).not.toMatch(/\b1 (months|meses)/);
    }
    expect(WORDS.en.shortTerm(0, "$523", "$10")).toBe("Your #1 here is a month-to-month plan, so its price can change every month. To keep the full $523 saving, you'd have to switch plans again if the price goes up. Comparing only plans locked for 12 months or more, the one with the lowest advertised price costs $10 more a year.");
    expect(WORDS.es.shortTerm(0, null, null)).toBe("Tu #1 aquí es un plan mes a mes, así que su precio puede cambiar cada mes. Comparando solo planes con precio fijo por 12 meses o más, el que anuncia el precio más bajo también es el más barato.");
    expect(SWITCH_WORDS.en.sub("A", "9", 0)).toContain("month to month");
    expect(SWITCH_WORDS.es.sub("A", "9", 0)).toContain("mes a mes");
  });
  it("short-price chip and payback", () => {
    expect(WORDS.es.monthPrice(1)).toBe("precio por 1 mes");
    expect(WORDS.es.monthPrice(3)).toBe("precio por 3 meses");
    expect(CURRENT_WORDS.es.mo(1)).toBe("1 mes");
    expect(WORDS.en.monthsUnder(1, 1000)).toBe("1 month under 1,000 kWh");
    expect(WORDS.es.monthsUnder(1, 1000)).toBe("1 mes por debajo de 1,000 kWh");
    expect(WORDS.en.monthsUnder(6, 1000)).toBe("6 months under 1,000 kWh");
    expect(PLAN_WORDS.es.readBy("hand-read by Claude Code, Nov 15 2026")).toBe("leída a mano por Claude Code, 15 nov 2026");
    expect(PLAN_WORDS.es.readBy("claude-haiku-5-5")).toBe("leída por claude-haiku-5-5");
    expect(PLAN_WORDS.en.readBy("hand-read by Claude Code, Nov 15 2026")).toBe("hand-read by Claude Code, Nov 15 2026");
  });
});
