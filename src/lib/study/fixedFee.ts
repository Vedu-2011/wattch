import { HEADLINE_OPTS, toClientPlan } from "@/lib/headline";
import { AREAS, type Area } from "@/lib/plans/ptc";
import type { PlanPricing, PlanRecord } from "@/lib/plans/schema";
import { LOCKED_MONTHS, rank } from "@/lib/rank";

/**
 * Zero-cent plans with a fixed monthly fee: the first block of power costs 0¢ (or close to it), and a base charge is
 * due every month. Plans that are only free at certain hours (free nights or weekends) are a different kind and don't
 * count. Costs and places come from rank(), the same code the plan list uses.
 */
export const NEAR_ZERO_CENTS = 0.5;
/** Average kWh a month: a small, a typical and a big home. */
export const STUDY_KWH = [600, 1100, 2100] as const;

/** The monthly fee and how many kWh it covers (null = no limit), or null when the plan isn't this kind. */
export function zeroCentBlock(p: PlanPricing): { feeDollars: number; includedKwh: number | null; overCents: number | null } | null {
  if (p.baseChargeDollars <= 0 || p.touPeriods.length) return null;
  // a label read with no block before the first price ("only above 1,000 kWh") means 0¢ up to there, as in energyDollars()
  const over = [...p.energyTiers].sort((a, b) => a.fromKwh - b.fromKwh).find((t) => t.cents > NEAR_ZERO_CENTS);
  if (!over) return { feeDollars: p.baseChargeDollars, includedKwh: null, overCents: null };
  return over.fromKwh > 0 ? { feeDollars: p.baseChargeDollars, includedKwh: over.fromKwh, overCents: over.cents } : null;
}

export type FixedFeeYear = {
  kwh: number;
  annual: number;
  avgCents: number;
  /** 1 = cheapest */
  place: number;
  of: number;
  best: { id: string; provider: string; planName: string; termMonths: number; annual: number };
  /** dollars a year over the cheapest plan, and over the cheapest one with its price locked 12+ months */
  overBest: number;
  overBestLocked: number | null;
  /** how many of the 12 months go past the included kWh */
  monthsOver: number;
};
export type FixedFeePlan = {
  id: string;
  provider: string;
  planName: string;
  termMonths: number;
  status: string;
  feeDollars: number;
  includedKwh: number | null;
  overCents: number | null;
  /** empty when Wattch doesn't rank the plan (not verified, variable, prepaid or delisted) */
  years: FixedFeeYear[];
};
export type FixedFeeArea = { area: Area; city: string; builtAt: string; listed: number; withPrices: number; found: FixedFeePlan[] };

const cents = (n: number) => Math.round(n * 100) / 100;

export function fixedFeeArea(area: Area, snap: { builtAt: string; plans: PlanRecord[] }): FixedFeeArea {
  const plans = snap.plans.map(toClientPlan);
  const runs = STUDY_KWH.map((kwh) => ({
    kwh,
    all: rank(plans, kwh, { ...HEADLINE_OPTS, area }),
    locked: rank(plans, kwh, { ...HEADLINE_OPTS, area, minTermMonths: LOCKED_MONTHS })[0],
  }));
  const found = snap.plans.flatMap((r): FixedFeePlan[] => {
    const block = r.pricing && zeroCentBlock(r.pricing);
    if (!r.pricing || !block) return [];
    const years = runs.flatMap(({ kwh, all, locked }): FixedFeeYear[] => {
      const at = all.findIndex((x) => x.plan.id === r.meta.id);
      if (at < 0) return [];
      const me = all[at], best = all[0];
      return [{
        kwh,
        annual: me.annual,
        avgCents: me.avgCents,
        place: at + 1,
        of: all.length,
        best: { id: best.plan.id, provider: best.plan.provider, planName: best.plan.planName, termMonths: best.plan.pricing!.termMonths, annual: best.annual },
        overBest: cents(me.annual - best.annual),
        overBestLocked: locked ? cents(me.annual - locked.annual) : null,
        monthsOver: block.includedKwh === null ? 0 : me.months.filter((m) => m > block.includedKwh!).length,
      }];
    });
    return [{ id: r.meta.id, provider: r.meta.provider, planName: r.meta.planName, termMonths: r.pricing.termMonths, status: r.check.status, ...block, years }];
  });
  return { area, city: AREAS[area].city, builtAt: snap.builtAt, listed: snap.plans.length, withPrices: snap.plans.filter((p) => p.pricing).length, found };
}
