import { describe, expect, it } from "vitest";
import { DRIFT_CHECK, PRICE_DRIFT } from "./priceDrift";

describe("price drift line", () => {
  it("names the read date and the measured Dec 20 counts in both languages", () => {
    expect(PRICE_DRIFT.en).toContain("Nov 16, 2026 read");
    expect(PRICE_DRIFT.en).toContain("Dec 20 (ZIP 77002): 86 of the 144 plans");
    expect(PRICE_DRIFT.es).toContain("16 de nov de 2026");
    expect(PRICE_DRIFT.es).toContain("86 de los 144 planes");
  });
  it("counts never add up to more than the plans listed", () => {
    expect(DRIFT_CHECK.changed + DRIFT_CHECK.same).toBeLessThanOrEqual(DRIFT_CHECK.listed);
  });
});
