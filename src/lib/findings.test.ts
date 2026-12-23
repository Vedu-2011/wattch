import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import saved from "../../data/study/findings.json";
import { computeFindings, csvRows, median, p90 } from "@/lib/findings";
import { FINDINGS_WORDS } from "@/lib/findingsWords";
import { yearFor } from "@/lib/rank";
import { DATASET, YEAR_KWH } from "@/lib/research";

const read = (area: "houston" | "dallas") => readFileSync(join(process.cwd(), "public", DATASET.files[area]), "utf8");
const AREA_KEYS = ["houston", "dallas"] as const;

describe("research findings (data/study/findings.json)", () => {
  it("is exactly what the script works out from today's CSVs", () => {
    expect(saved).toEqual(computeFindings({ houston: read("houston"), dallas: read("dallas") }, saved.source));
    expect(saved.source).toEqual(AREA_KEYS.map((a) => `public${DATASET.files[a]}`));
  });

  // a second count written a different way (sorting, not counting), so a mistake in findings.ts can't check itself
  it.each(AREA_KEYS)("%s: a separate recount from the CSV gives the same numbers", (area) => {
    const rows = csvRows(read(area)), a = saved.areas[area];
    const threshold = (r: Record<string, string>) => r.bill_credits.split(" | ").some((c) => /^\$[\d.]+ @ [1-9]/.test(c) && !c.includes("needs extra"));
    const verified = rows.filter((r) => r.check_status === "verified"), ranked = rows.filter((r) => r.yearly_cost_1100_kwh_usd !== "");
    expect([a.plans, a.verified, a.ranked]).toEqual([rows.length, verified.length, ranked.length]);
    expect(a.creditPlans).toBe(verified.filter(threshold).length);
    expect(a.creditSharePct).toBeCloseTo((100 * verified.filter(threshold).length) / verified.length, 1);

    expect(a.creditMinKwh).toBe(Math.min(...verified.filter(threshold).map((r) => Number(/@ ([1-9][\d.]*)/.exec(r.bill_credits)![1]))));
    expect(a.shortTerm).toBe(ranked.filter((r) => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"].includes(r.term_months)).length);
    // no listed plan outside the run, verified or not, is as cheap as the last plan in it
    const listed = rows.map((r) => ({ price: Number(r.ptc_price_1000_kwh), credit: verified.includes(r) && threshold(r) })).sort((x, y) => x.price - y.price);
    expect(listed.slice(0, a.cheapestRunCredit).every((r) => r.credit)).toBe(true);
    expect(listed[a.cheapestRunCredit].price).toBeGreaterThan(listed[a.cheapestRunCredit - 1].price);

    const byPrice = [...ranked].sort((x, y) => Number(x.ptc_price_1000_kwh) - Number(y.ptc_price_1000_kwh));

    for (const kwh of YEAR_KWH) {
      const s = a.sizes[`${kwh}`], col = `yearly_cost_${kwh}_kwh_usd`;
      const gaps = ranked.map((r) => Number(r[col]) / (0.12 * kwh) - Number(r.ptc_price_1000_kwh)).sort((x, y) => x - y);
      const middle = (v: number[]) => (v[Math.ceil(v.length / 2 - 0.5)] + v[Math.floor(v.length / 2 - 0.5)]) / 2;
      const group = (credit: boolean) => ranked.filter((r) => threshold(r) === credit).map((r) => Number(r[col]) / (0.12 * kwh) - Number(r.ptc_price_1000_kwh)).sort((x, y) => x - y);
      for (const [got, want] of [[s.gap, gaps], [s.gapCredit, group(true)], [s.gapOther, group(false)]] as const) {
        expect(Math.abs(got.median - middle(want))).toBeLessThan(0.0051);
        expect(Math.abs(got.min - want[0])).toBeLessThan(0.0051);
        expect(Math.abs(got.max - want[want.length - 1])).toBeLessThan(0.0051);
      }
      expect(gaps.filter((g) => g <= s.gap.p90 + 0.005).length / gaps.length).toBeGreaterThanOrEqual(0.9);
      expect(gaps.filter((g) => g < s.gap.p90 - 0.005).length / gaps.length).toBeLessThan(0.9);
      expect(s.gapCredit.plans + s.gapOther.plans).toBe(ranked.length);

      const prices = byPrice.map((r) => Number(r.ptc_price_1000_kwh)), costs = ranked.map((r) => Number(r[col])).sort((x, y) => x - y);
      const movers = ranked.filter((r) => {
        const p = Number(r.ptc_price_1000_kwh), c = Number(r[col]);
        return costs.indexOf(c) - prices.lastIndexOf(p) > 20 || prices.indexOf(p) - costs.lastIndexOf(c) > 20;
      });
      expect(s.moved).toBe(movers.length);
      expect(s.movedCredit).toBe(movers.filter(threshold).length);
      const mid = (v: number[], x: number) => (v.indexOf(x) + v.lastIndexOf(x)) / 2;
      expect(s.movedMidRank).toBe(ranked.filter((r) => Math.abs(mid(prices, Number(r.ptc_price_1000_kwh)) - mid(costs, Number(r[col]))) > 20).length);
    }
  });

  it("plans sold in both areas: a separate recount", () => {
    const [h, d] = AREA_KEYS.map((a) => csvRows(read(a)).filter((r) => r.yearly_cost_1100_kwh_usd !== ""));
    const both = h.filter((r) => d.some((x) => x.provider === r.provider && x.plan_name === r.plan_name)).map((r) => `${r.provider}\n${r.plan_name}`);
    expect(saved.sharedPlans).toBe(new Set(both).size);
  });

  it("a big home really earns every usage credit in every month (the 'read it with care' line)", () => {
    for (const a of AREA_KEYS) {
      const lowest = Math.min(...yearFor(2100, true, a));
      for (const r of csvRows(read(a)).filter((x) => x.check_status === "verified" && x.trap_types.split(" | ").includes("credit"))) {
        expect(Number(/@ ([\d.]+)/.exec(r.bill_credits)![1])).toBeLessThanOrEqual(lowest);
      }
    }
  });

  it("median and nearest-rank 90th percentile", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(p90([10, 9, 8, 7, 6, 5, 4, 3, 2, 1])).toBe(9);
    expect(p90([1, 2, 3])).toBe(3);
  });

  it("English and Spanish say the same things with the same numbers", () => {
    const { en, es } = FINDINGS_WORDS;
    expect(Object.keys(es)).toEqual(Object.keys(en));
    const nums = (s: string) => (s.match(/\d[\d,.]*\d|\d/g) ?? []);
    for (const [a, b] of [[en.points(saved), es.points(saved)], [en.care(saved), es.care(saved)], [en.how, es.how]]) {
      expect(b.length).toBe(a.length);
      a.forEach((s, i) => { expect(nums(b[i])).toEqual(nums(s)); expect(s + b[i]).not.toMatch(/NaN|undefined|Infinity/); });
    }
    expect(es.ask.length).toBe(en.ask.length);
  });

  it("the sentences stay true: a credit plan really costs more, and the median plan really is close", () => {
    for (const a of AREA_KEYS) for (const k of YEAR_KWH) {
      const s = saved.areas[a].sizes[`${k}`];
      expect(s.gapCredit.median).toBeGreaterThan(1);
      expect(Math.abs(s.gap.median)).toBeLessThan(0.5);
      expect(s.movedCredit).toBeGreaterThan(s.moved / 2);
    }
  });
});
