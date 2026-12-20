import { describe, expect, it } from "vitest";
import { METER_WORDS, SMT_GUIDE_URL, SMT_URL } from "@/lib/meterWords";

const CODES = ["empty", "tooBig", "noKwh", "noDate", "endOnly", "zone", "negative", "generation", "badRows", "noRows", "short", "big"];

describe("meter panel words", () => {
  for (const lang of ["en", "es"] as const) {
    it(`${lang}: three steps, a plain message for every way the file can fail`, () => {
      const t = METER_WORDS[lang];
      expect(t.steps).toHaveLength(3);
      for (const c of CODES) expect(Object.keys(t.errors), c).toContain(c);
      expect(t.errors.short(5)).toContain("5");
    });
  }
  it("the privacy line says nothing is uploaded or stored, in both languages", () => {
    expect(METER_WORDS.en.privacy).toMatch(/only/i);
    expect(METER_WORDS.en.privacy).toMatch(/Nothing is uploaded or stored/);
    expect(METER_WORDS.es.privacy).toMatch(/No se sube ni se guarda nada/);
  });
  it("links go to Smart Meter Texas", () => {
    expect(new URL(SMT_URL).hostname).toBe("www.smartmetertexas.com");
    expect(new URL(SMT_GUIDE_URL).hostname).toBe("www.smartmetertexas.com");
  });
  it("Spanish and English steps are different text", () => {
    METER_WORDS.es.steps.forEach((s, i) => expect(s).not.toBe(METER_WORDS.en.steps[i]));
  });
});
