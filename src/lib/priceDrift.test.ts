import { describe, expect, it } from "vitest";
import { DRIFT_CHECK, priceDrift } from "./priceDrift";

describe("price drift line", () => {
  it("Houston names the read date and the measured Dec 22 counts in both languages", () => {
    expect(priceDrift("en", "houston")).toContain("Dec 22, 2026 read");
    expect(priceDrift("en", "houston")).toContain("Dec 22 (Houston, ZIP 77002): 0 of the 143 plans");
    expect(priceDrift("en", "houston")).toContain("the other 13 are plans whose labels Wattch couldn't read");
    expect(priceDrift("es", "houston")).toContain("22 de dic de 2026");
    expect(priceDrift("es", "houston")).toContain("0 de los 143 planes");
  });
  it("Dallas was not live-checked, so it gets the dated line without Houston's counts", () => {
    for (const lang of ["en", "es"] as const) {
      const s = priceDrift(lang, "dallas");
      expect(s).not.toContain("77002");
      expect(s).not.toContain("143");
      expect(s).toMatch(/2026/);
    }
  });
  it("counts never add up to more than the plans listed", () => {
    expect(DRIFT_CHECK.changed + DRIFT_CHECK.same).toBeLessThanOrEqual(DRIFT_CHECK.listed);
  });
});
