import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShortTermNote } from "@/components/Wall";
import { HEADLINE_OPTS, headline } from "@/lib/headline";
import { words } from "@/lib/i18n";
import { clientPlans } from "@/lib/plans/data";
import { LOCKED_MONTHS, lockedCompare, rank } from "@/lib/rank";
import { BOX_KWH, actionBox } from "./actionData";
import { BoxShortNote } from "./CheckBox";

vi.mock("server-only", () => ({}));

const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("the honesty line in the home 'Check my plan' result", () => {
  for (const area of ["houston", "dallas"] as const) {
    it(`${area}: at every chip, a best plan under 12 months always has the line, with lockedCompare()'s numbers`, () => {
      const plans = clientPlans(area);
      actionBox(area).best.forEach((b, i) => {
        const opts = { ...HEADLINE_OPTS, area };
        const term = rank(plans, BOX_KWH[i], opts)[0].plan.pricing!.termMonths ?? 0;
        const want = lockedCompare(plans, BOX_KWH[i], opts);
        expect(b.short !== null).toBe(term < LOCKED_MONTHS);
        expect(b.short).toEqual(want && { term: want.term, gap: want.gap, tied: want.tied });
      });
    });

    it(`${area}: on the headline plan it reads exactly like /wall, in English and Spanish`, () => {
      const plans = clientPlans(area);
      const h = headline(plans, area);
      const short = lockedCompare(plans, h.kwh, { ...HEADLINE_OPTS, area })!;
      for (const lang of ["en", "es"] as const) {
        const wall = text(renderToStaticMarkup(ShortTermNote({ short, save: h.gap, onLock: () => {}, w: words(lang, area) })));
        const box = text(renderToStaticMarkup(BoxShortNote({ short, save: h.gap, qs: "kwh=1100", lang, area })));
        expect(box).toBe(wall);
      }
    });
  }

  it("with no saving on the card (just shopping, already on the best plan) it leaves the saving out, and links to the 12+ filter", () => {
    const html = renderToStaticMarkup(BoxShortNote({ short: { term: 3, gap: 146.2, tied: false }, save: null, qs: "kwh=1100", lang: "en", area: "houston" }));
    expect(text(html)).toBe("Your #1 here is a 3-month plan, so its price can change after 3 months. Comparing only plans locked for 12 months or more, the one with the lowest advertised price costs $146 more a year. Show only plans locked 12+ months");
    expect(html).toContain("/wall?kwh=1100&amp;lock=1");
  });
});
