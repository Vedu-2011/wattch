import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const { heroStats } = await import("@/lib/hero");
const { costlyLine, heroLabel, labelRows } = await import("@/lib/heroLabel");
const { clientPlans, labelText } = await import("@/lib/plans/data");

const pricing = (over: object = {}) => ({
  baseChargeDollars: 0, energyTiers: [{ fromKwh: 0, cents: 12.42 }], tduCentsPerKwh: 6.5333, tduMonthlyDollars: 4.9,
  credits: [{ minKwh: 1000, maxKwh: null, dollars: 125, label: "Residential Usage Credit", conditional: false }],
  usageFees: [], amortizedFees: [], touPeriods: [], termMonths: 12,
  earlyTerminationFee: { dollars: 15, perMonthRemaining: true }, labelAvg: { k500: 19.9, k1000: 6.9, k2000: 12.9 }, notes: [],
  ...over,
});

describe("labelRows", () => {
  it("prints the label's lines and marks only the usage credit as the costly one", () => {
    const rows = labelRows(pricing() as never, "CenterPoint");
    expect(rows.map((r) => r.value)).toEqual(["12.42¢ per kWh", "$0", "−$125 only if usage ≥ 1,000 kWh", "$4.90 per month", "6.5333¢ per kWh"]);
    expect(rows.filter((r) => r.hot).map((r) => r.name)).toEqual(["Residential Usage Credit"]);
  });
  it("does not mark an autopay credit as the trap", () => {
    const rows = labelRows(pricing({ credits: [{ minKwh: 0, maxKwh: null, dollars: 5, label: "Autopay", conditional: true }] }) as never, "Oncor");
    expect(rows.some((r) => r.hot)).toBe(false);
  });
});

describe("costlyLine", () => {
  it("finds the label's own line for the credit", () => {
    const text = "Energy Charge 12.42¢ per kWh\nResidential Usage Credit $125 per billing cycle when usage >=1000 kWh\nDelivery $4.9";
    expect(costlyLine(text, pricing() as never)).toBe("Residential Usage Credit $125 per billing cycle when usage >=1000 kWh");
  });
  it("is null without text or without a trap", () => {
    expect(costlyLine(null, pricing() as never)).toBeNull();
    expect(costlyLine("no numbers", pricing({ credits: [] }) as never)).toBeNull();
  });
});

describe("heroLabel on the real data", () => {
  for (const area of ["houston", "dallas"] as const) {
    it(`${area}: the hero label is the top trap plan, with its printed averages and one hot line`, () => {
      const plans = clientPlans(area);
      const card = heroStats(plans, 1100, 5, "en", area).cards[0];
      const h = heroLabel(plans, card.id, 1100, area, labelText(card.id))!;
      expect(h.planName).toBe(card.planName);
      expect(h.avg.k1000).toBe(card.sticker);
      expect(h.months).toHaveLength(12);
      expect(h.rows.filter((r) => r.hot).length).toBeGreaterThanOrEqual(1);
    });
  }
});
