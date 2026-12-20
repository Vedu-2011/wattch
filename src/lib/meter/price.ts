import type { PlanPricing } from "@/lib/plans/schema";
import type { MeterProfile } from "./profile";
import { PLAN_HOURS } from "./touHours";
import { WINDOWS } from "./windows";

/** Per-month shares for every touPeriods entry: shares[month 0–11][period]. */
export type MonthShares = number[][];

/**
 * The time-of-use split a plan would really bill on, month by month, from the meter file's time-of-day shares.
 * Returns null — "can't tell, keep the label's split" — when the plan has no time-of-use periods, its hours are not in
 * touHours.ts, the file has no times of day, or the periods no longer line up with the stored hours.
 */
export function realTouShares(planId: string, p: PlanPricing, profile: MeterProfile | null | undefined): MonthShares | null {
  const rules = PLAN_HOURS[planId];
  if (!profile?.shares || !rules || p.touPeriods.length === 0 || rules.periods.length !== p.touPeriods.length) return null;
  const shares = profile.shares;
  return Array.from({ length: 12 }, (_, m) => {
    const win = (id: string) => shares[id as keyof typeof shares]?.[m] ?? 0;
    const out = rules.periods.map((r) => {
      if (r === "rest") return 0;
      if (typeof r === "string") return win(r);
      return r.months.includes(m + 1) ? win(r.w) : 0;
    });
    const used = rules.periods.reduce((s, r, i) => (typeof r === "object" || r === "rest" ? s : s + out[i]), 0);
    const restIdx = rules.periods.indexOf("rest");
    if (restIdx >= 0) out[restIdx] = Math.max(0, 1 - used);
    // an overlay credit (TXU's Cool Summer Bonus) "will never exceed your total daytime energy charges"
    rules.periods.forEach((r, i) => {
      if (typeof r !== "object" || out[i] === 0 || p.touPeriods[i].cents >= 0 || restIdx < 0) return;
      const room = (out[restIdx] * p.touPeriods[restIdx].cents) / Math.abs(p.touPeriods[i].cents);
      out[i] = Math.min(out[i], room);
    });
    return out;
  });
}

/** How much of your year really fell in the plan's headline period, next to what its label assumes. */
export type RealShare = { real: number; label: number; en: string; es: string };

export function realHeadlineShare(planId: string, p: PlanPricing, profile: MeterProfile | null | undefined, months: readonly number[]): RealShare | null {
  const shares = realTouShares(planId, p, profile);
  const h = PLAN_HOURS[planId]?.headline;
  if (!shares || !h) return null;
  const total = months.reduce((s, k) => s + k, 0);
  if (total <= 0) return null;
  const real = months.reduce((s, k, m) => s + k * shares[m][h.index], 0) / total;
  return { real, label: p.touPeriods[h.index].share, en: h.en, es: h.es };
}

/** True when the file has what it takes to price at least one time-of-use plan for real. */
export const hasTimeOfDay = (profile: MeterProfile | null | undefined) => !!profile?.shares && WINDOWS.every((w) => profile.shares![w.id]?.length === 12);
