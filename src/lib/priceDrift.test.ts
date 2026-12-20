import { describe, expect, it } from "vitest";
import { DRIFT_CHECK, priceDrift } from "./priceDrift";

describe("price drift line", () => {
  it("Houston names the read date and the measured Dec 20 counts in both languages", () => {
    expect(priceDrift("en", "houston")).toContain("Nov 16, 2026 read");
    expect(priceDrift("en", "houston")).toContain("Dec 20 (Houston, ZIP 77002): 86 of the 144 plans");
    expect(priceDrift("en", "houston")).toContain("the other 30");
    expect(priceDrift("es", "houston")).toContain("16 de nov de 2026");
    expect(priceDrift("es", "houston")).toContain("86 de los 144 planes");
  });
  it("Dallas was not live-checked, so it gets the dated line without Houston's counts", () => {
    for (const lang of ["en", "es"] as const) {
      const s = priceDrift(lang, "dallas");
      expect(s).not.toContain("77002");
      expect(s).not.toContain("144");
      expect(s).toMatch(/2026/);
    }
  });
  it("counts never add up to more than the plans listed", () => {
    expect(DRIFT_CHECK.changed + DRIFT_CHECK.same).toBeLessThanOrEqual(DRIFT_CHECK.listed);
  });
});
