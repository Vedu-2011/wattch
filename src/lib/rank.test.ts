import { describe, expect, it } from "vitest";
import type { PlanPricing } from "@/lib/plans/schema";
import { cheapestRange, type ClientPlan, ptcTopPick, rank, rankable, reveal, traps, whyLine } from "./rank";
import { questions } from "./questions";
import { SEASON_SHAPE, TEXAS_AVG_KWH, seasonalYear } from "./seasons";

const pricing = (over: Partial<PlanPricing> = {}): PlanPricing => ({
  baseChargeDollars: 0, energyTiers: [{ fromKwh: 0, cents: 10 }], tduCentsPerKwh: 6.5333, tduMonthlyDollars: 4.9,
  credits: [], usageFees: [], amortizedFees: [], touPeriods: [], termMonths: 12,
  earlyTerminationFee: { dollars: 150, perMonthRemaining: false }, labelAvg: { k500: 0, k1000: 0, k2000: 0 }, notes: [], ...over,
});
const plan = (id: string, p: PlanPricing, over: Partial<ClientPlan> = {}): ClientPlan => ({
  id, provider: `P${id}`, planName: `Plan ${id}`, rateType: "Fixed", renewablePct: 0, prepaid: false, timeOfUse: false, eflUrl: "", enrollUrl: "",
  ptc: { k500: 20, k1000: 15, k2000: 14 }, status: "verified", via: "direct", fetchedAt: "", readMs: 0, message: "", rows: [], pricing: p, ...over,
});

// AP Gas Simple Saver 3, as read from its label (verified to 19.2 / 6.2 / 12.2)
const apGas = pricing({ energyTiers: [{ fromKwh: 0, cents: 11.649 }], tduCentsPerKwh: 6.5611, credits: [{ minKwh: 1000, maxKwh: null, dollars: 125, label: "Usage credit", conditional: false }] });
const flat11 = pricing({ energyTiers: [{ fromKwh: 0, cents: 3.5 }] }); // ~10¢ all-in, like the real winner

describe("Houston seasons (ERCOT Coast profiles, 2023–2025)", () => {
  it("12 months that average to 1.0", () => {
    expect(SEASON_SHAPE).toHaveLength(12);
    expect(SEASON_SHAPE.reduce((s, v) => s + v, 0) / 12).toBeCloseTo(1, 3);
  });
  it("August is about twice April (summer AC)", () => {
    expect(SEASON_SHAPE[7] / SEASON_SHAPE[3]).toBeGreaterThan(1.9);
    expect(SEASON_SHAPE[7] / SEASON_SHAPE[3]).toBeLessThan(2.2);
  });
  it("average Texas home uses about 1,117 kWh a month", () => {
    expect(TEXAS_AVG_KWH).toBe(1117);
  });
  it("a 1,100 kWh home dips under 1,000 kWh in 6 months", () => {
    expect(seasonalYear(1100).filter((m) => m < 1000)).toHaveLength(6);
  });
});

describe("ranking", () => {
  it("a credit plan that wins on a flat 1,000 kWh loses once seasons are real", () => {
    const plans = [plan("ap", apGas), plan("flat", flat11)];
    expect(rank(plans, 1000, { seasons: false })[0].plan.id).toBe("ap");
    expect(rank(plans, 1000, { seasons: true })[0].plan.id).toBe("flat");
  });
  it("yearly cost = the 12 real months added up", () => {
    const r = rank([plan("flat", flat11)], 1100)[0];
    const expected = seasonalYear(1100).reduce((s, k) => s + Math.round((k * (3.5 + 6.5333) / 100 + 4.9) * 100) / 100, 0);
    expect(r.annual).toBeCloseTo(expected, 1);
    expect(r.months).toEqual(seasonalYear(1100));
  });
  it("skips variable-rate, prepaid and unverified plans", () => {
    const plans = [plan("v", flat11, { rateType: "Variable" }), plan("pp", flat11, { prepaid: true }), plan("m", flat11, { status: "mismatch" }), plan("ok", flat11)];
    expect(rankable(plans).map((p) => p.id)).toEqual(["ok"]);
  });
  it("the 12+ month filter drops short price locks", () => {
    const plans = [plan("short", pricing({ ...flat11, termMonths: 3 })), plan("year", pricing({ ...flat11, termMonths: 12 }))];
    expect(rank(plans, 1000, { minTermMonths: 12 }).map((r) => r.plan.id)).toEqual(["year"]);
    expect(rank(plans, 1000)).toHaveLength(2);
  });
  it("autopay credits count only when asked", () => {
    const auto = pricing({ credits: [{ minKwh: 0, maxKwh: null, dollars: 10, label: "Autopay", conditional: true }] });
    const p = [plan("a", auto)];
    expect(rank(p, 1000, { includeConditional: true, seasons: false })[0].annual + 120).toBeCloseTo(rank(p, 1000, { includeConditional: false, seasons: false })[0].annual, 2);
  });
  it("Power to Choose's #1 is the lowest printed price at 1,000 kWh", () => {
    expect(ptcTopPick([plan("a", flat11, { ptc: { k500: 20, k1000: 9, k2000: 12 } }), plan("b", apGas, { ptc: { k500: 19.2, k1000: 6.2, k2000: 12.2 } })])?.id).toBe("b");
  });
  it("cheapestRange finds where a plan stops winning", () => {
    const plans = [plan("ap", apGas), plan("flat", flat11)];
    const r = cheapestRange(plans, "ap", { seasons: false });
    expect(r).not.toBeNull();
    expect(r!.from).toBeGreaterThanOrEqual(1000);
  });
});

describe("the reveal", () => {
  it("says what the lowest advertised price costs you a year, and why", () => {
    const plans = [plan("flat", flat11), plan("ap", apGas, { ptc: { k500: 19.2, k1000: 6.2, k2000: 12.2 } })];
    const r = reveal(plans, 1100);
    expect(r.best?.plan.id).toBe("flat");
    expect(r.pick?.plan.id).toBe("ap");
    expect(r.pickRank).toBe(2);
    expect(r.gap).toBeCloseTo(r.pick!.annual - r.best!.annual, 2);
    expect(r.gap).toBeGreaterThan(0);
    expect(r.why).toBe("Its $125 credit only kicks in at 1,000 kWh. You'd miss it 6 months a year — $750 gone.");
  });
});

describe("plans tied for the lowest advertised price", () => {
  const ptc = { k500: 19.2, k1000: 6.2, k2000: 12.2 };
  it("when your best plan is one of them, the lowest advertised price costs you nothing extra", () => {
    // "a" would win the tie by its id; the best plan has to be the pick instead
    const r = reveal([plan("a", apGas, { ptc }), plan("flat", flat11, { ptc })], 1100);
    expect(r.best?.plan.id).toBe("flat");
    expect(r.pick?.plan.id).toBe("flat");
    expect(r.gap).toBe(0);
    expect(r.tied).toBe(true);
  });
  it("when none of them is your best plan, the gap stays and the tie is flagged", () => {
    const r = reveal([plan("flat", flat11), plan("a", apGas, { ptc }), plan("b", apGas, { ptc })], 1100);
    expect(r.pick?.plan.id).toBe("a");
    expect(r.gap).toBeGreaterThan(0);
    expect(r.tied).toBe(true);
    expect(reveal([plan("flat", flat11), plan("a", apGas, { ptc })], 1100).tied).toBe(false);
  });
});

describe("whyLine — every number comes from the label and the math", () => {
  it("stepped credits ($35 at 1,000, $50 at 2,000): the big one, as in the chart, plus what the smaller step still pays", () => {
    const p: PlanPricing = { ...apGas, credits: [
      { minKwh: 1000, maxKwh: 1999.999, dollars: 35, label: "credit", conditional: false },
      { minKwh: 2000, maxKwh: null, dollars: 50, label: "both credits", conditional: false },
    ] };
    const flat = (k: number) => Array.from({ length: 12 }, () => k);
    expect(whyLine(p, flat(1500))).toBe("Its $50 credit needs 2,000 kWh a month. You'd never get it. From 1,000 kWh you'd still get $35, 12 months a year.");
    expect(whyLine(p, flat(2500))).toBe("Its $50 credit needs 2,000 kWh a month — you'd get it every month.");
    expect(whyLine(p, flat(900))).toBe("Its $50 credit needs 2,000 kWh a month. You'd never get it.");
    // 2 months get nothing, 4 get $35, 6 get $50
    const mixed = [900, 900, 1500, 1500, 1500, 1500, ...flat(2500).slice(6)];
    expect(whyLine(p, mixed)).toBe("Its $50 credit only kicks in at 2,000 kWh. You'd miss it 6 months a year — $300 gone. From 1,000 kWh you'd still get $35, 4 months a year.");
    expect(questions(p, mixed)[0].why).toContain("$300"); // the questions list on the same page counts it the same way
    expect(whyLine(p, mixed, "es")).toBe("Su crédito de $50 solo llega a partir de 2,000 kWh. Te lo perderías 6 meses al año — $300 perdidos. Desde 1,000 kWh sí recibirías $35, 4 meses al año.");
  });
  it("a credit that stops at a top limit still says so", () => {
    const p: PlanPricing = { ...apGas, credits: [{ minKwh: 1000, maxKwh: 2000, dollars: 50, label: "credit", conditional: false }] };
    const months = [2500, ...Array.from({ length: 11 }, () => 1500)];
    expect(whyLine(p, months)).toBe("Its $50 credit only kicks in at between 1,000 kWh and 2,000 kWh. You'd miss it 1 month a year — $50 gone.");
  });
  it("credit you'd always get", () => {
    expect(whyLine(apGas, seasonalYear(1600))).toMatch(/you'd get it every month/);
  });
  it("credit you'd never get", () => {
    expect(whyLine(apGas, seasonalYear(500))).toMatch(/never get it/);
  });
  it("minimum-use fee months", () => {
    const p = pricing({ usageFees: [{ belowKwh: 1000, dollars: 9.95, label: "Minimum usage fee" }] });
    expect(whyLine(p, seasonalYear(1100))).toBe("It charges $10 in any month under 1,000 kWh. That's 6 months a year for you.");
  });
  it("higher price above a tier", () => {
    const p = pricing({ energyTiers: [{ fromKwh: 0, cents: 9 }, { fromKwh: 1000, cents: 14 }] });
    expect(whyLine(p, seasonalYear(1100))).toBe("Power past 1,000 kWh costs 14.0¢ instead of 9.0¢. You'd go past it 6 months a year.");
  });
  it("free-hours plans", () => {
    const p = pricing({ touPeriods: [{ label: "Nights", share: 0.43, cents: 0 }, { label: "Day", share: 0.57, cents: 18.6 }] });
    expect(whyLine(p, seasonalYear(1100))).toMatch(/assumes 43%/);
  });
  it("plain plans have nothing surprising to say", () => {
    expect(whyLine(flat11, seasonalYear(1100))).toBeNull();
  });
});

describe("traps", () => {
  it("labels a usage credit as a bill-credit cliff", () => {
    expect(traps(apGas).map((t) => t.key)).toContain("credit");
  });
  it("labels tiers, time-of-use and setup fees", () => {
    const p = pricing({ energyTiers: [{ fromKwh: 0, cents: 9 }, { fromKwh: 1000, cents: 14 }], touPeriods: [{ label: "x", share: 1, cents: 9 }], amortizedFees: [{ dollars: 50, months: 12, label: "Setup" }] });
    expect(traps(p).map((t) => t.key)).toEqual(expect.arrayContaining(["tier", "tou", "setup"]));
  });
});
