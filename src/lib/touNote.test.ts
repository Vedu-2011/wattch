import { describe, expect, it } from "vitest";
import { PLAN_HOURS } from "./meter/touHours";
import { PLAN_WORDS } from "./planWords";

describe("time-of-use note on plan pages (no meter file loaded)", () => {
  it("says the label's split is used every month, and offers the meter file only where Wattch knows the plan's hours", () => {
    expect(PLAN_WORDS.en.labelSplitOnly(true)).toBe("This is a time-of-use plan. Wattch uses the label's own split of hours for every month, unless you load your Smart Meter Texas file on the plan list.");
    expect(PLAN_WORDS.en.labelSplitOnly(false)).toBe("This is a time-of-use plan. Wattch uses the label's own split of hours for every month.");
    expect(PLAN_WORDS.es.labelSplitOnly(true)).toContain("a menos que cargues tu archivo de Smart Meter Texas");
    expect(PLAN_WORDS.es.labelSplitOnly(false)).not.toContain("Smart Meter Texas");
    expect(Object.keys(PLAN_HOURS).length).toBeGreaterThan(0);
  });
});
