import type { Area } from "@/lib/plans/ptc";
import { headline } from "@/lib/headline";
import { type ClientPlan, type Ranked, hasCliff, rankable } from "@/lib/rank";

/**
 * Power to Choose's results page opens with three filters already on: fixed rate, plans without a minimum usage fee or credit,
 * and plans without tiered pricing. So it hides every bill-credit plan until you pick Show All Plans.
 * This is the same filter on our own read labels. defaultPage.test.ts checks it against a saved copy of the real page
 * (test-data/ptc/results-77002.html).
 */
export function onDefaultPage(p: ClientPlan): boolean {
  if (!p.pricing || p.rateType.toLowerCase() !== "fixed") return false;
  return !hasCliff(p.pricing) && p.pricing.energyTiers.length <= 1;
}

export type DefaultPageGap = {
  /** cents per kWh at 1,000 kWh: the lowest advertised price on the default page */
  cents: number;
  /** every ranked plan advertised at that price (it can be a tie), cheapest year first */
  lowest: Ranked[];
  /** yearly dollars above the best plan of the whole list: the worst of the tied plans */
  mostOver: number;
};

/** What the lowest advertised price on the default page costs over the headline year, against the same best plan. */
export function defaultPageGap(plans: ClientPlan[], area: Area = "houston"): DefaultPageGap | null {
  const { ranked, best } = headline(plans, area);
  const shown = rankable(plans).filter(onDefaultPage);
  if (!best || !shown.length) return null;
  const cents = Math.min(...shown.map((p) => p.ptc.k1000));
  const ids = new Set(shown.filter((p) => p.ptc.k1000 === cents).map((p) => p.id));
  const lowest = ranked.filter((r) => ids.has(r.plan.id));
  return { cents, lowest, mostOver: Math.max(...lowest.map((r) => r.annual)) - best.annual };
}
