import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShortTermNote } from "@/components/Wall";
import { words } from "./i18n";
import { HEADLINE_KWH, HEADLINE_OPTS, headline, toClientPlan } from "./headline";
import { NO_FILTERS, filterOpts } from "./params";
import { AREAS, type Area } from "./plans/ptc";
import { PlanRecord } from "./plans/schema";
import { LOCKED_MONTHS, lockedCompare, rank, reveal } from "./rank";

const load = (area: Area) => (JSON.parse(readFileSync(AREAS[area].dataFile, "utf8")).plans as unknown[]).map((p) => toClientPlan(PlanRecord.parse(p)));
const text = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("the 3-month honesty line", () => {
  for (const area of ["houston", "dallas"] as const) {
    it(`${area}: the 12+ month number is exactly what the wall's 'Price locked 12+ months' toggle shows`, () => {
      const plans = load(area);
      const opts = { ...HEADLINE_OPTS, area };
      const short = lockedCompare(plans, HEADLINE_KWH, opts);
      expect(short).not.toBeNull();
      expect(short!.term).toBeLessThan(LOCKED_MONTHS);
      expect(short!.term).toBe(headline(plans, area).best!.plan.pricing!.termMonths);
      // the toggle on /wall: filterOpts({ locked: true }) → minTermMonths 12
      const toggled = reveal(plans, HEADLINE_KWH, { ...opts, ...filterOpts({ ...NO_FILTERS, locked: true }) });
      expect(short!.gap).toBe(toggled.gap);
      expect(short!.best.plan.id).toBe(toggled.best!.plan.id);
      expect(short!.best.plan.pricing!.termMonths).toBeGreaterThanOrEqual(LOCKED_MONTHS);
      expect(short!.gap).toBeLessThan(headline(plans, area).gap);
    });
  }

  it("Houston on the Dec 22 read: $372 with the 3-month #1, $146 when only 12+ month plans count (vs True Value 12)", () => {
    const plans = load("houston");
    const h = headline(plans, "houston");
    const short = lockedCompare(plans, HEADLINE_KWH, { ...HEADLINE_OPTS, area: "houston" })!;
    expect(Math.round(h.gap)).toBe(372);
    expect(short.term).toBe(3);
    expect(Math.round(short.gap)).toBe(146);
    expect(short.best.plan.planName).toBe("True Value 12");
    expect(Math.round(short.best.annual)).toBe(1557);
    expect(short.pick.plan.id).toBe(h.pick!.plan.id);
  });

  it("is null when your #1 already lasts 12+ months, or the 12+ month filter is already on", () => {
    const plans = load("houston");
    const opts = { ...HEADLINE_OPTS, area: "houston" as const };
    expect(lockedCompare(plans, HEADLINE_KWH, { ...opts, minTermMonths: 12 })).toBeNull();
    const yearOnly = plans.filter((p) => (p.pricing?.termMonths ?? 0) >= 12);
    expect(rank(yearOnly, HEADLINE_KWH, opts)[0].plan.pricing!.termMonths).toBeGreaterThanOrEqual(12);
    expect(lockedCompare(yearOnly, HEADLINE_KWH, opts)).toBeNull();
  });

  it("says plainly you'd have to switch again to keep the full saving, in English and Spanish, with the toggle", () => {
    const plans = load("houston");
    const h = headline(plans, "houston");
    const short = lockedCompare(plans, HEADLINE_KWH, { ...HEADLINE_OPTS, area: "houston" })!;
    const en = text(renderToStaticMarkup(ShortTermNote({ short, save: h.gap, onLock: () => {}, w: words("en", "houston") })));
    expect(en).toBe("Your #1 here is a 3-month plan, so its price can change after 3 months. To keep the full $372 saving, you'd have to switch plans again after 3 months. Comparing only plans locked for 12 months or more, the one with the lowest advertised price costs $146 more a year. Show only plans locked 12+ months");
    const es = text(renderToStaticMarkup(ShortTermNote({ short, save: h.gap, onLock: () => {}, w: words("es", "houston") })));
    expect(es).toBe("Tu #1 aquí es un plan de 3 meses, así que su precio puede cambiar después de 3 meses. Para conservar todo el ahorro de $372, tendrías que cambiar de plan otra vez después de 3 meses. Comparando solo planes con precio fijo por 12 meses o más, el que anuncia el precio más bajo cuesta $146 más al año. Mostrar solo planes con precio fijo 12+ meses");
  });

  it("when the lowest advertised price is also the best 12+ month plan, it says so instead of a $0 gap", () => {
    const plans = load("houston");
    const short = lockedCompare(plans, HEADLINE_KWH, { ...HEADLINE_OPTS, area: "houston" })!;
    const out = text(renderToStaticMarkup(ShortTermNote({ short: { ...short, gap: 0 }, save: 372, w: words("en", "houston") })));
    expect(out).toContain("the one with the lowest advertised price is the cheapest.");
    expect(out).not.toContain("$0");
  });
});
