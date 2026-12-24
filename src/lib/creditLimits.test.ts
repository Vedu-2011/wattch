import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import raw from "../../data/plans.json";
import rawDallas from "../../data/plans-dallas.json";
import { avgCents, monthlyBill } from "./bill";
import { parseSnapshot } from "./plans/snapshot";

// A label that says "more than 999 kWh" pays nothing at exactly 999. The bill uses kwh >= minKwh, so minKwh must be 1000.
const OVER = /(?:exceeds|greater than|more than|above(?! or equal)|over|>(?!\s*=))\s*([\d,]+)\s*kWh/gi;
const areas = [["houston", raw, "data/text"], ["dallas", rawDallas, "data/text-dallas"]] as const;

/** Usage credits whose own label text says "more than N kWh", with that N. */
const strict = areas.flatMap(([area, snap, dir]) => parseSnapshot(snap).plans.flatMap((p) => {
  const file = `${dir}/${p.meta.id}.txt`;
  const credits = (p.pricing?.credits ?? []).filter((c) => c.minKwh > 0);
  if (!credits.length || !existsSync(file)) return [];
  const limits = [...readFileSync(file, "utf8").matchAll(OVER)].map((m) => Number(m[1].replace(/,/g, "")));
  return credits.flatMap((c) => limits.filter((n) => Math.abs(n - c.minKwh) <= 1).map((n) => ({ area, id: p.meta.id, pricing: p.pricing!, credit: c, n })));
}));

describe("bill credits start where the label says", () => {
  it("finds the labels that say 'more than N kWh' (so the checks below aren't empty)", () => {
    expect(strict.length).toBeGreaterThan(0);
  });

  it.each(strict)("$area $id: no credit at exactly $n kWh, unless the label's own printed price includes it", ({ pricing, credit, n }) => {
    // Spark's Sure Saver 12 says "greater than 1,000", but the price it prints at 1,000 kWh already has the $100 off
    const printed = n === 1000 ? pricing.labelAvg.k1000 : null;
    if (printed !== null && credit.minKwh === n) expect(Math.abs(avgCents(pricing, n) - printed)).toBeLessThanOrEqual(0.11);
    else expect(credit.minKwh).toBe(n + 1);
  });

  it("Prime 12 and Flash Value: $125 more at 999 kWh than at 1,000", () => {
    const at = (id: string, kwh: number) => monthlyBill(parseSnapshot(raw).plans.find((p) => p.meta.id === id)!.pricing!, kwh);
    expect([at("36372", 999), at("36372", 1000)]).toEqual([186.13, 61.31]);
    for (const id of ["36619", "39531"]) expect([at(id, 999), at(id, 1000)]).toEqual([194.81, 70]);
  });
});
