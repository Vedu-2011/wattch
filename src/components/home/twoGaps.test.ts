import { describe, expect, it, vi } from "vitest";
import { headline } from "@/lib/headline";
import { heroStats } from "@/lib/hero";
import { clientPlans } from "@/lib/plans/data";
import { ACTION_WORDS } from "./actionWords";
import { actionBox } from "./actionData";

vi.mock("server-only", () => ({}));

describe("the home line that tells the page's two dollar numbers apart", () => {
  for (const area of ["houston", "dallas"] as const) {
    it(`${area}: the numbers are the headline gap and the label plan's cost over its own advertised price`, () => {
      const plans = clientPlans(area);
      const gap = actionBox(area).headline.gap;
      const top = heroStats(plans, 1100, 5, "en", area).cards[0];
      expect(gap).toBe(Math.round(headline(plans, area).gap));
      expect(top.over).not.toBe(gap);
      for (const lang of ["en", "es"] as const) {
        const line = ACTION_WORDS[lang].twoGaps(top.over, gap);
        expect(line.match(/\$[\d,]+/g)).toEqual([top.over, gap].map((n) => `$${Math.round(n).toLocaleString("en-US")}`));
      }
    });
  }

  it("Houston on the Dec 22 read: $899 and $372, in plain words", () => {
    const top = heroStats(clientPlans("houston"), 1100).cards[0];
    expect(ACTION_WORDS.en.twoGaps(top.over, actionBox("houston").headline.gap))
      .toBe("$899 is this plan against its own advertised price. The $372 up top is the plan with the lowest advertised price against the best plan.");
  });
});
