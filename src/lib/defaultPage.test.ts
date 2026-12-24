import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { clientPlans } = await import("@/lib/plans/data");
const { headline } = await import("@/lib/headline");
const { defaultPageGap, onDefaultPage } = await import("@/lib/defaultPage");
const { hasCliff, rankable } = await import("@/lib/rank");

// The real results page for a Houston ZIP, saved as it opened (default filters, nothing clicked).
const page = readFileSync("test-data/ptc/results-77002.html", "utf8");
const shownIds = new Set([...page.matchAll(/id="plan_(\d+)"/g)].map((m) => m[1]));
const plans = clientPlans("houston");

describe("Power to Choose's default page", () => {
  it("our filter picks the same ranked plans as the saved page", () => {
    expect(shownIds.size).toBeGreaterThan(100);
    const ranked = rankable(plans);
    // both kinds are there, so the check below can fail in either direction
    expect(ranked.filter(onDefaultPage).length).toBeGreaterThan(80);
    expect(ranked.filter((p) => !onDefaultPage(p)).length).toBeGreaterThan(10);
    expect(ranked.filter((p) => onDefaultPage(p) !== shownIds.has(p.id)).map((p) => p.id)).toEqual([]);
  });

  it("the plan with the lowest advertised price is a bill-credit plan, so the default page hides it", () => {
    const pick = headline(plans, "houston").pick!.plan;
    expect(hasCliff(pick.pricing!)).toBe(true);
    expect(onDefaultPage(pick)).toBe(false);
    expect(shownIds.has(pick.id)).toBe(false);
  });

  it("the lowest price our filter finds is the lowest price among the plans on the saved page", () => {
    const d = defaultPageGap(plans, "houston")!;
    const saved = rankable(plans).filter((p) => shownIds.has(p.id));
    const cents = Math.min(...saved.map((p) => p.ptc.k1000));
    expect(d.cents).toBe(cents);
    // every plan the page shows, also the ones Wattch couldn't read or rank: none is advertised lower
    const all = plans.filter((p) => shownIds.has(p.id));
    expect(all.length).toBeGreaterThan(saved.length);
    expect(Math.min(...all.map((p) => p.ptc.k1000))).toBe(cents);
    expect(d.lowest.map((r) => r.plan.id).sort()).toEqual(saved.filter((p) => p.ptc.k1000 === cents).map((p) => p.id).sort());
  });

  it("the gap there is much smaller than the headline gap, measured against the same best plan", () => {
    const h = headline(plans, "houston");
    const d = defaultPageGap(plans, "houston")!;
    expect(d.mostOver).toBeCloseTo(Math.max(...d.lowest.map((r) => r.annual - h.best!.annual)), 6);
    expect(d.mostOver).toBeGreaterThanOrEqual(0);
    expect(d.mostOver).toBeLessThan(h.gap / 2);
  });

  it("the write-up says the numbers the engine computes", () => {
    const d = defaultPageGap(plans, "houston")!;
    const text = readFileSync("docs/DEVPOST-genhacks-v3.md", "utf8");
    expect(text).toContain(`"${d.cents}¢"`);
    expect(text).toContain(`at most $${Math.round(d.mostOver)} more a year`);
  });

  it("no plans, no claim", () => {
    expect(defaultPageGap([], "houston")).toBeNull();
  });
});
