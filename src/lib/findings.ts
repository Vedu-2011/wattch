import { type Area, parseCsv } from "@/lib/plans/ptc";
import { YEAR_KWH } from "@/lib/research";

/**
 * The "What the data shows" numbers on /research, worked out from the published CSVs and nothing else, so anyone can
 * redo them from the download. scripts/research-findings.ts writes the result to data/study/findings.json.
 */

export const STICKER_KWH = 1000;
/** A plan "moves" when its place changes by more than this many. */
export const MOVE_PLACES = 20;
export type YearKwh = (typeof YEAR_KWH)[number];

export type Gap = { plans: number; median: number; p90: number; min: number; max: number };
export type SizeFindings = {
  /** real yearly ¢/kWh minus the advertised 1,000 kWh price, ¢/kWh */
  gap: Gap; gapCredit: Gap; gapOther: Gap;
  /** plans whose place changes by more than MOVE_PLACES (ties get the benefit of the doubt), and how many are credit plans */
  moved: number; movedCredit: number;
  /** same count when tied plans share the middle place instead (a check on the tie rule) */
  movedMidRank: number;
};
export type AreaFindings = {
  plans: number; verified: number; ranked: number;
  /** verified plans with a credit you only get from a set kWh a month, and with a minimum-use fee above $0 */
  creditPlans: number; feePlans: number; creditSharePct: number;
  creditProviders: number; creditMinKwh: number; rankedCredit: number;
  /** from the lowest advertised price up, over every listed plan: how many credit plans in a row before the first plan
   * without one (a plan that isn't verified ends the run too, since its credits aren't known) */
  cheapestRunCredit: number;
  /** ranked plans with a contract under 12 months */
  shortTerm: number;
  sizes: Record<`${YearKwh}`, SizeFindings>;
};
export type Findings = { source: string[]; stickerKwh: number; movePlaces: number; areas: Record<Area, AreaFindings>; sharedPlans: number };

type Row = Record<string, string>;
export function csvRows(text: string): Row[] {
  const [head, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const r2 = (v: number) => Math.round(v * 100) / 100 + 0; // + 0 turns -0 into 0
const asc = (v: number[]) => [...v].sort((a, b) => a - b);
export function median(v: number[]): number {
  const s = asc(v), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/** Nearest-rank 90th percentile: the smallest value that at least 90% of plans are at or below. */
export const p90 = (v: number[]) => asc(v)[Math.ceil((v.length * 9) / 10) - 1];
const gapOf = (v: number[]): Gap => ({ plans: v.length, median: r2(median(v)), p90: r2(p90(v)), min: r2(Math.min(...v)), max: r2(Math.max(...v)) });

/** First and last place a value can hold when the list is sorted low to high (they differ only for ties). */
const places = (all: number[], v: number) => ({ first: all.filter((x) => x < v).length + 1, last: all.filter((x) => x <= v).length });

const isCredit = (r: Row) => r.trap_types.split(" | ").includes("credit");
const hasFee = (r: Row) => [...r.usage_fees.matchAll(/\$([\d.]+)/g)].some((m) => Number(m[1]) > 0);
const sticker = (r: Row) => Number(r.ptc_price_1000_kwh);

function sizeFindings(ranked: Row[], kwh: YearKwh): SizeFindings {
  const cost = ranked.map((r) => Number(r[`yearly_cost_${kwh}_kwh_usd`]));
  const price = ranked.map(sticker);
  const gap = cost.map((c, i) => (c * 100) / (12 * kwh) - price[i]);
  const credit = ranked.map(isCredit);
  const spots = ranked.map((_, i) => ({ a: places(price, price[i]), b: places(cost, cost[i]) }));
  // the smallest move that any order of the tied plans allows
  const moved = spots.map(({ a, b }) => Math.max(b.first - a.last, a.first - b.last, 0) > MOVE_PLACES);
  const mid = spots.map(({ a, b }) => Math.abs((a.first + a.last) / 2 - (b.first + b.last) / 2) > MOVE_PLACES);
  return {
    gap: gapOf(gap), gapCredit: gapOf(gap.filter((_, i) => credit[i])), gapOther: gapOf(gap.filter((_, i) => !credit[i])),
    moved: moved.filter(Boolean).length, movedCredit: moved.filter((m, i) => m && credit[i]).length, movedMidRank: mid.filter(Boolean).length,
  };
}

export function areaFindings(rows: Row[]): AreaFindings {
  const verified = rows.filter((r) => r.check_status === "verified");
  const ranked = rows.filter((r) => r.ranked === "yes");
  const credit = verified.filter(isCredit);
  // a tie at the first plan without a credit ends the run, so the count never depends on how ties are ordered
  const firstOther = Math.min(...rows.filter((r) => r.ptc_price_1000_kwh && !credit.includes(r)).map(sticker));
  return {
    plans: rows.length, verified: verified.length, ranked: ranked.length,
    creditPlans: credit.length, feePlans: verified.filter(hasFee).length, creditSharePct: Math.round((credit.length / verified.length) * 1000) / 10,
    creditProviders: new Set(credit.map((r) => r.provider)).size,
    creditMinKwh: Math.min(...credit.flatMap((r) => [...r.bill_credits.matchAll(/@ ([\d.]+)–/g)].map((m) => Number(m[1])).filter((k) => k > 0))),
    rankedCredit: ranked.filter(isCredit).length,
    cheapestRunCredit: credit.filter((r) => sticker(r) < firstOther).length,
    shortTerm: ranked.filter((r) => Number(r.term_months) < 12).length,
    sizes: Object.fromEntries(YEAR_KWH.map((k) => [k, sizeFindings(ranked, k)])) as AreaFindings["sizes"],
  };
}

export function computeFindings(csv: Record<Area, string>, source: string[]): Findings {
  const h = csvRows(csv.houston), d = csvRows(csv.dallas);
  const names = (rows: Row[]) => new Set(rows.filter((r) => r.ranked === "yes").map((r) => JSON.stringify([r.provider, r.plan_name])));
  const inDallas = names(d);
  return {
    source, stickerKwh: STICKER_KWH, movePlaces: MOVE_PLACES,
    areas: { houston: areaFindings(h), dallas: areaFindings(d) },
    sharedPlans: [...names(h)].filter((x) => inDallas.has(x)).length,
  };
}
