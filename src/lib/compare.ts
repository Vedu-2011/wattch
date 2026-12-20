import { findCliffs, monthlyBill } from "@/lib/bill";
import type { PlanPricing, PlanRecord } from "@/lib/plans/schema";

/** Why a plan's yearly number isn't firm (same rule as the ranking in rank.ts), or null when it is. */
export function notFirm(r: PlanRecord): "variable" | "prepaid" | "unverified" | null {
  if (r.check.status !== "verified" || !r.pricing) return "unverified";
  if (r.meta.prepaid) return "prepaid";
  if (r.meta.rateType.toLowerCase() === "variable") return "variable";
  return null;
}

/** Two plans over the same 12 months: each month's bill, the yearly totals, and who wins which months. Code only. */
export function compareYear(a: PlanPricing, b: PlanPricing, months: number[], opts: { includeConditional?: boolean; sharesA?: readonly (readonly number[])[] | null; sharesB?: readonly (readonly number[])[] | null } = {}) {
  const { sharesA, sharesB, ...bill } = opts;
  const rows = months.map((kwh, i) => {
    const ba = monthlyBill(a, kwh, { ...bill, touShares: sharesA?.[i] }), bb = monthlyBill(b, kwh, { ...bill, touShares: sharesB?.[i] });
    return { kwh, a: ba, b: bb, cheaper: ba < bb ? "a" : bb < ba ? "b" : "tie" } as const;
  });
  const total = (k: "a" | "b") => Math.round(rows.reduce((s, r) => s + r[k], 0) * 100) / 100;
  const ta = total("a"), tb = total("b");
  return {
    rows,
    totalA: ta,
    totalB: tb,
    diff: Math.round((tb - ta) * 100) / 100, // > 0: B costs more
    winsA: rows.filter((r) => r.cheaper === "a").length,
    winsB: rows.filter((r) => r.cheaper === "b").length,
    cliffsA: findCliffs(a),
    cliffsB: findCliffs(b),
  };
}
