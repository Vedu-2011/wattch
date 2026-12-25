import { describe, expect, it, vi } from "vitest";
import { clientPlans } from "@/lib/plans/data";
import { actionBox } from "./actionData";

vi.mock("server-only", () => ({}));

describe("the home page's sample plan", () => {
  for (const area of ["houston", "dallas"] as const) {
    it(`${area}: is a real, checked, fixed 12-month plan with a price at every usage chip`, () => {
      const box = actionBox(area);
      const inBox = box.plans.find((p) => p.id === box.sampleId)!;
      const record = clientPlans(area).find((p) => p.id === box.sampleId)!;
      expect(record.status).toBe("verified");
      expect(record.rateType).toBe("Fixed");
      expect(record.pricing!.termMonths).toBe(12);
      expect(inBox.unranked).toBeNull();
      expect(inBox.at.every(Boolean)).toBe(true);
    });
  }

  it("is GridPlus 12 while that plan is on both lists (Dec 22 read)", () => {
    for (const area of ["houston", "dallas"] as const) {
      const box = actionBox(area);
      expect(box.plans.find((p) => p.id === box.sampleId)?.planName).toBe("GridPlus 12");
    }
  });
});
