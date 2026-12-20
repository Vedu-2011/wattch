import { LIST_DATE } from "@/lib/listDate";
import type { Area } from "@/lib/plans/ptc";
import type { PlanPricing } from "@/lib/plans/schema";
import { type ClientPlan, rankable, traps } from "@/lib/rank";
import { shapeFor } from "@/lib/seasons";

/**
 * The data behind /api/plans.json and the Chrome extension's bundled copy (extension/plans.json): every plan Wattch
 * read, keyed by Power to Choose's own plan ID, with only the numbers the bill math needs. The extension prices a plan
 * at the visitor's usage with extension/bill.js, a plain-JS copy of src/lib/bill that a test keeps in step.
 */

/** The bill fields only (no label notes, no printed averages). */
export type ExtPricing = Pick<
  PlanPricing,
  "baseChargeDollars" | "energyTiers" | "tduCentsPerKwh" | "tduMonthlyDollars" | "credits" | "usageFees" | "amortizedFees" | "touPeriods" | "termMonths"
>;

/** Why a plan gets no true cost: the extension says so instead of guessing. */
export type NoCostReason = "variable" | "prepaid" | "unchecked" | "delisted";

export type ExtPlan = {
  id: string;
  area: Area;
  provider: string;
  planName: string;
  /** null when Wattch won't put a yearly price on it (see `why`) */
  pricing: ExtPricing | null;
  why: NoCostReason | null;
  /** Power to Choose's printed averages (¢/kWh at 500/1,000/2,000) when Wattch read the label. If the page shows
   *  different ones now, the provider changed the price since, and the extension won't show the old cost. */
  read: { k500: number; k1000: number; k2000: number };
  /** usage traps: bill-credit cliffs, minimum-use fees, other price cliffs (src/lib/rank traps(), "over" tone) */
  traps: { key: string; label: string }[];
};

export type ExtData = {
  version: 1;
  builtAt: string;
  /** the day Wattch read the labels, in Texas time, as the site words it ("Nov 16") */
  readOn: string;
  site: string;
  defaultKwh: number;
  /** each area's 12-month shape (multiply by the average month to get the year the app prices) */
  shapes: Record<Area, number[]>;
  plans: Record<string, ExtPlan>;
};

/** Where the extension links back to. */
export const EXT_SITE = "https://getwattch.vercel.app";

const TRAP_KEYS = new Set(["credit", "minfee", "cliff"]);

const billOnly = (p: PlanPricing): ExtPricing => ({
  baseChargeDollars: p.baseChargeDollars,
  energyTiers: p.energyTiers,
  tduCentsPerKwh: p.tduCentsPerKwh,
  tduMonthlyDollars: p.tduMonthlyDollars,
  credits: p.credits,
  usageFees: p.usageFees,
  amortizedFees: p.amortizedFees,
  touPeriods: p.touPeriods,
  termMonths: p.termMonths,
});

function reasonFor(p: ClientPlan): NoCostReason {
  if (p.listed === false) return "delisted";
  if (p.prepaid) return "prepaid";
  if (p.rateType.toLowerCase() === "variable") return "variable";
  return "unchecked";
}

function toExt(p: ClientPlan, area: Area, ranked: Set<string>): ExtPlan {
  const ok = ranked.has(p.id);
  return {
    id: p.id,
    area,
    provider: p.provider,
    planName: p.planName,
    pricing: ok && p.pricing ? billOnly(p.pricing) : null,
    why: ok ? null : reasonFor(p),
    read: { k500: p.ptc.k500, k1000: p.ptc.k1000, k2000: p.ptc.k2000 },
    traps: p.pricing ? traps(p.pricing).filter((t) => TRAP_KEYS.has(t.key)).map(({ key, label }) => ({ key, label })) : [],
  };
}

export function buildExtensionData(byArea: Record<Area, ClientPlan[]>, o: { builtAt: string; site: string; defaultKwh: number }): ExtData {
  const plans: Record<string, ExtPlan> = {};
  for (const area of Object.keys(byArea) as Area[]) {
    const ranked = new Set(rankable(byArea[area]).map((p) => p.id));
    for (const p of byArea[area]) plans[p.id] = toExt(p, area, ranked);
  }
  return {
    version: 1,
    builtAt: o.builtAt,
    readOn: LIST_DATE.en,
    site: o.site,
    defaultKwh: o.defaultKwh,
    shapes: { houston: [...shapeFor("houston")], dallas: [...shapeFor("dallas")] },
    plans,
  };
}
