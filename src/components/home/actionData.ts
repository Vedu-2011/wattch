import "server-only";
import { HEADLINE_OPTS, headline } from "@/lib/headline";
import { clientPlans, signupLinks } from "@/lib/plans/data";
import { AREAS, type Area } from "@/lib/plans/ptc";
import type { PlanPricing } from "@/lib/plans/schema";
import { lockedCompare, rank, traps } from "@/lib/rank";

/** The three usage chips on the first screen (the same presets as the usage picker). The middle one is the headline's. */
export const BOX_KWH = [600, 1100, 2100] as const;

/** One cost at one chip: the year's bill and the real ¢/kWh, straight from rank(). */
export type BoxCost = { annual: number; cents: number };

/** A plan you can type into "What plan are you on?". No pricing: only what the result card prints. */
export type BoxPlan = {
  id: string; planName: string; provider: string;
  /** the price Power to Choose prints at 1,000 kWh, in ¢ */
  sticker: number;
  /** the first trap on its label that costs money (a TRAP_LABELS key), or null */
  trap: string | null;
  /** why it isn't ranked (its price can change, prepaid, or it left the list), null when it is */
  unranked: "prepaid" | "variable" | "other" | null;
  /** its early-exit fee from its own label, for the switch-or-wait math */
  fee: PlanPricing["earlyTerminationFee"];
  /** one cost per chip in BOX_KWH order; null when unranked */
  at: (BoxCost | null)[];
};

/** The honesty line's numbers when the best plan is locked under 12 months (lockedCompare(), same as /wall):
 *  its term, and what the lowest-advertised plan costs over the best plan among only 12+ month ones. */
export type BoxShort = { term: number; gap: number; tied: boolean };

/** The cheapest plan at one chip, with what "Switch for me" needs (sign-up link, label link, pricing for the reminder). */
export type BoxBest = BoxCost & { id: string; name: string; provider: string; sticker: number; signup: string | null; efl: string | null; pricing: PlanPricing; short: BoxShort | null };

/** The headline: the plan with the lowest advertised price costs `gap` more a year than the best plan at 1,100 kWh. tied = other plans share that price. */
export type BoxHeadline = { gap: number; kwh: number; city: string; tied: boolean; pickId: string | null };

/** sampleId = the plan "Try it with a sample plan" fills in, for visitors with no Texas plan of their own. */
export type AreaBox = { plans: BoxPlan[]; best: BoxBest[]; headline: BoxHeadline; sampleId: string | null };

/** A common fixed 12-month plan, listed in both areas. If it leaves the list, the first other ranked one with a trap stands in. */
const SAMPLE_NAME = "GridPlus 12";

/**
 * Everything the first-screen check needs for one area, worked out on the server with the same engine and options
 * as the headline (rank() + HEADLINE_OPTS). The browser only looks numbers up and runs switchMath; no new math here.
 */
export function actionBox(area: Area): AreaBox {
  const plans = clientPlans(area);
  const links = signupLinks(area);
  const ranks = BOX_KWH.map((kwh) => rank(plans, kwh, { ...HEADLINE_OPTS, area }));
  const byId = ranks.map((r) => new Map(r.map((x) => [x.plan.id, x])));
  const boxPlans: BoxPlan[] = plans
    .filter((p) => p.status === "verified" && p.pricing)
    .map((p) => {
      const at = byId.map((m) => { const r = m.get(p.id); return r ? { annual: r.annual, cents: r.avgCents } : null; });
      const ranked = at.every(Boolean);
      const variable = p.rateType.toLowerCase() === "variable";
      return {
        id: p.id, planName: p.planName, provider: p.provider, sticker: p.ptc.k1000,
        trap: traps(p.pricing!).find((t) => t.tone === "over")?.key ?? null,
        unranked: ranked ? null : p.prepaid ? "prepaid" : variable ? "variable" : "other",
        fee: p.pricing!.earlyTerminationFee,
        at: ranked ? at : at.map(() => null),
      };
    });
  const steady = new Set(plans.filter((p) => p.rateType.toLowerCase() === "fixed" && p.pricing?.termMonths === 12).map((p) => p.id));
  const samples = boxPlans.filter((p) => steady.has(p.id) && !p.unranked);
  const sample = samples.find((p) => p.planName === SAMPLE_NAME) ?? samples.find((p) => p.trap) ?? samples[0];
  const best: BoxBest[] = ranks.map((r, i) => {
    const b = r[0];
    const short = lockedCompare(plans, BOX_KWH[i], { ...HEADLINE_OPTS, area });
    return {
      id: b.plan.id, name: b.plan.planName, provider: b.plan.provider, sticker: b.plan.ptc.k1000,
      annual: b.annual, cents: b.avgCents,
      signup: links[b.plan.id]?.signup ?? null, efl: links[b.plan.id]?.efl ?? null, pricing: b.plan.pricing!,
      short: short && { term: short.term, gap: short.gap, tied: short.tied },
    };
  });
  const h = headline(plans, area);
  return { plans: boxPlans, best, headline: { gap: Math.round(h.gap), kwh: h.kwh, city: AREAS[area].city, tied: h.tied, pickId: h.pick?.plan.id ?? null }, sampleId: sample?.id ?? null };
}
