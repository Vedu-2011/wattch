import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { toClientPlan } from "@/lib/headline";
import { AREAS } from "@/lib/plans/ptc";
import { PlanRecord } from "@/lib/plans/schema";
import { rank } from "@/lib/rank";
import { readMeterFile, type MeterProfile } from ".";
import { dayHeavyHome, syntheticCsv } from "./synthetic";

// SYNTHETIC home: ~12% of its power at night, where a Chariot "Bright Nights" label assumes 35%.
const read = (): MeterProfile => {
  const r = readMeterFile(syntheticCsv({ from: { y: 2025, mo: 12 }, months: 12, kwhAt: dayHeavyHome }));
  if (!r.ok) throw new Error("synthetic file should read");
  return r.profile;
};

describe("the ranking uses the real meter split", () => {
  const plans = (JSON.parse(readFileSync(AREAS.houston.dataFile, "utf8")).plans as unknown[]).map((p) => toClientPlan(PlanRecord.parse(p)));
  const meter = read();
  const opts = { months: meter.months, includeConditional: true };

  it("a night-free plan costs more once the real, smaller night share is used; plans without hours don't move", () => {
    const label = rank(plans, 1100, opts), real = rank(plans, 1100, { ...opts, meter });
    const pick = (r: typeof label, id: string) => r.find((x) => x.plan.id === id)!;
    expect(pick(real, "34725").annual).toBeGreaterThan(pick(label, "34725").annual + 20);
    const flat = label.find((x) => x.plan.pricing!.touPeriods.length === 0)!;
    expect(pick(real, flat.plan.id).annual).toBe(flat.annual);
  });
  it("no meter means exactly the old numbers", () => {
    expect(rank(plans, 1100, { ...opts, meter: null }).map((r) => r.annual)).toEqual(rank(plans, 1100, opts).map((r) => r.annual));
  });
});
