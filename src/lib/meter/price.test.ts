import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { annualCost, monthlyBill } from "@/lib/bill";
import { parseSnapshot } from "@/lib/plans/snapshot";
import type { PlanRecord } from "@/lib/plans/schema";
import { readMeterFile, profileFromParam, profileToParam, realHeadlineShare, realTouShares, type MeterProfile } from ".";
import { PLAN_HOURS } from "./touHours";
import { dayHeavyHome, nightHeavyHome, syntheticCsv } from "./synthetic";
import { WINDOWS } from "./windows";

const load = (f: string) => parseSnapshot(JSON.parse(readFileSync(join(process.cwd(), "data", f), "utf8"))).plans as PlanRecord[];
const houston = load("plans.json");
const dallas = load("plans-dallas.json");
const plan = (id: string) => [...houston, ...dallas].find((r) => r.meta.id === id)!;
// Dec 22 2026: Power to Choose now lists id 36599 as "Simple Value 12" (flat price). The TXU Free Nights & Cool Summer record
// and label it was checked against are kept in data/archive/2026-11-16/ so its Cool Summer Bonus logic stays tested.
const RETIRED_LABEL = { "36599": "text-36599.txt" } as const;
const retiredPlan = (id: keyof typeof RETIRED_LABEL) =>
  (parseSnapshot(JSON.parse(readFileSync(join(process.cwd(), "data/archive/2026-11-16/plans.json"), "utf8"))).plans as PlanRecord[]).find((r) => r.meta.id === id)!;

const YEAR = { from: { y: 2025, mo: 12 }, months: 12 };
const profile = (kwhAt: (d: number, h: number, mo: number) => number): MeterProfile => {
  const r = readMeterFile(syntheticCsv({ ...YEAR, kwhAt }));
  if (!r.ok) throw new Error("synthetic file should read");
  return r.profile;
};

describe("priced on your real time of day (synthetic homes)", () => {
  const bn = plan("34725"); // Chariot Bright Nights 12 (Houston): label assumes 35% of use at night, nights free
  const p = bn.pricing!;

  it("a home that uses less at night than the label assumes pays MORE than the label's price", () => {
    const day = profile(dayHeavyHome);
    const shares = realTouShares("34725", p, day)!;
    const labelYear = annualCost(p, day.months);
    const realYear = annualCost(p, day.months, { touSharesByMonth: shares });
    expect(realYear).toBeGreaterThan(labelYear);
    // by hand for January (slot 0): kwh × (night share × 0¢ + (1 − night share) × 6.59¢)
    const k = day.months[0], n = day.shares!["night23-6"][0];
    const energy = (k * (1 - n) * 6.59) / 100;
    const label = (k * 0.65 * 6.59) / 100;
    expect(monthlyBill(p, k, { touShares: shares[0] }) - monthlyBill(p, k)).toBeCloseTo(energy - label, 1);
  });

  it("a home that uses more at night than the label assumes pays LESS", () => {
    const night = profile(nightHeavyHome);
    expect(annualCost(p, night.months, { touSharesByMonth: realTouShares("34725", p, night)! })).toBeLessThan(annualCost(p, night.months));
  });

  it("with exactly the label's split the real price equals the label price", () => {
    const same: MeterProfile = { months: Array(12).fill(1000), shares: Object.fromEntries(WINDOWS.map((w) => [w.id, Array(12).fill(w.id === "night23-6" ? 0.35 : 0.2)])) as MeterProfile["shares"] };
    expect(annualCost(p, same.months, { touSharesByMonth: realTouShares("34725", p, same)! })).toBeCloseTo(annualCost(p, same.months), 2);
  });

  it("the two periods of a two-period plan always add up to 1", () => {
    for (const row of realTouShares("34725", p, profile(dayHeavyHome))!) expect(row[0] + row[1]).toBeCloseTo(1, 6);
  });

  it("headline: your real night share next to the label's 35%", () => {
    const day = profile(dayHeavyHome);
    const h = realHeadlineShare("34725", p, day, day.months)!;
    expect(h.label).toBe(0.35);
    expect(h.real).toBeGreaterThan(0.05);
    expect(h.real).toBeLessThan(0.2);
    expect(h.en).toContain("11 PM");
  });

  it("Free Weekends: a home with little weekend use pays more than the 30% label split", () => {
    const fw = plan("10615").pricing!;
    const home = profile((dow) => (dow === 0 || dow === 6 ? 0.3 : 1));
    const shares = realTouShares("10615", fw, home)!;
    expect(shares[0][1]).toBeLessThan(0.3);
    expect(annualCost(fw, home.months, { touSharesByMonth: shares })).toBeGreaterThan(annualCost(fw, home.months));
  });

  it("Days plans: credit covers only the 9 AM–4 PM use you really have", () => {
    const d = plan("17330").pricing!;
    const home = profile((_dow, h) => (h >= 9 && h < 16 ? 0.1 : 1)); // out all day
    const [row] = realTouShares("17330", d, home)!;
    expect(row[0]).toBeLessThan(0.33);
    expect(row[0] + row[1]).toBeCloseTo(1, 6);
    expect(annualCost(d, home.months, { touSharesByMonth: realTouShares("17330", d, home)! })).toBeGreaterThan(annualCost(d, home.months));
  });

  it("TXU Free Nights: the Cool Summer Bonus applies only July–September and never beats the daytime charge", () => {
    const t = retiredPlan("36599").pricing!;
    const home = profile(nightHeavyHome);
    const shares = realTouShares("36599", t, home)!;
    expect(shares[0][2]).toBe(0); // January: no bonus
    expect(shares[6][2]).toBeGreaterThan(0); // July
    for (const row of shares) {
      // bonus credit (25% of the daytime rate on bonus kWh) can't pass the daytime charge
      expect(row[2] * Math.abs(t.touPeriods[2].cents)).toBeLessThanOrEqual(row[1] * t.touPeriods[1].cents + 1e-9);
    }
    // an all-night home: day share 0 → no bonus at all
    const allNight = profile((_d, h) => (h >= 21 || h < 5 ? 3 : 0.0001));
    expect(realTouShares("36599", t, allNight)![6][2]).toBeLessThan(0.02);
  });

  it("can't tell → null (keeps the label's split) for a normal plan, a plan without stored hours, or daily-only files", () => {
    const flat = houston.find((r) => r.pricing && r.pricing.touPeriods.length === 0 && r.check.status === "verified")!;
    const day = profile(dayHeavyHome);
    expect(realTouShares(flat.meta.id, flat.pricing!, day)).toBeNull();
    expect(realTouShares("36601", plan("36601").pricing!, day)).toBeNull();
    const daily = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: () => 1, shape: "daily" }));
    if (!daily.ok) throw new Error("daily should read");
    expect(realTouShares("34725", p, daily.profile)).toBeNull();
    expect(realHeadlineShare("34725", p, daily.profile, daily.profile.months)).toBeNull();
  });
});

describe("the link (?t=) round-trips", () => {
  it("encode → decode gives the same shares", () => {
    const day = profile(dayHeavyHome);
    const t = profileToParam(day)!;
    const back = profileFromParam(t, day.months)!;
    expect(back.shares).toEqual(day.shares);
    expect(t.length).toBeLessThan(260);
  });
  it("garbage is ignored, not guessed", () => {
    const m = Array(12).fill(800);
    expect(profileFromParam("1.2.3", m)).toBeNull();
    expect(profileFromParam(null, m)).toBeNull();
    expect(profileFromParam("x", m)).toBeNull();
    const ok = profileToParam(profile(dayHeavyHome))!;
    expect(profileFromParam(ok, null)).toBeNull();
    expect(profileFromParam(ok.replace("0.", "9999."), m)).toBeNull();
    expect(profileToParam({ months: m, shares: null })).toBeNull();
  });
});

describe("stored hours match the labels", () => {
  const text = (id: string) => {
    if (id in RETIRED_LABEL) return readFileSync(join(process.cwd(), "data/archive/2026-11-16", RETIRED_LABEL[id as keyof typeof RETIRED_LABEL]), "utf8").replace(/\s+/g, " ");
    for (const d of ["text", "text-dallas"]) {
      try { return readFileSync(join(process.cwd(), "data", d, `${id}.txt`), "utf8").replace(/\s+/g, " "); } catch { /* try the next folder */ }
    }
    return null;
  };
  it("every stored quote is in that plan's own label text", () => {
    for (const [id, h] of Object.entries(PLAN_HOURS)) {
      const t = text(id);
      expect(t, `label text for ${id}`).not.toBeNull();
      for (const q of h.quotes) expect(t!, `${id}: ${q}`).toContain(q.replace(/\s+/g, " "));
    }
  });
  it("each plan's periods line up with the label data (same count, a free/zero period where the hours say so)", () => {
    for (const [id, h] of Object.entries(PLAN_HOURS)) {
      const tp = (id in RETIRED_LABEL ? retiredPlan(id as keyof typeof RETIRED_LABEL) : plan(id)).pricing!.touPeriods;
      expect(tp.length, id).toBe(h.periods.length);
      expect(h.headline.index).toBeLessThan(tp.length);
    }
  });
  it("every time-of-use plan in the data is either stored or deliberately left as can't-tell", () => {
    const cant = new Set(["36601"]); // Dallas TXU: its label check does not add up, so it is never ranked
    for (const r of [...houston, ...dallas]) {
      if (!r.pricing?.touPeriods.length || r.check.status !== "verified") continue;
      expect(PLAN_HOURS[r.meta.id] !== undefined || cant.has(r.meta.id), r.meta.id).toBe(true);
    }
  });
});
