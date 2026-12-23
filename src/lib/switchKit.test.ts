import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PlanRecord, type PlanPricing } from "@/lib/plans/schema";
import { PTC_HOME, clipText, contractEnd, feeLine, kitIcs, signupUrl, trapLines } from "./switchKit";

const plans = ["data/plans.json", "data/plans-dallas.json"].flatMap((f) => (JSON.parse(readFileSync(f, "utf8")).plans as unknown[]).map((r) => PlanRecord.parse(r)));
const base: PlanPricing = {
  baseChargeDollars: 0, energyTiers: [{ fromKwh: 0, cents: 10 }], tduCentsPerKwh: 5, tduMonthlyDollars: 4.39, credits: [], usageFees: [],
  amortizedFees: [], touPeriods: [], termMonths: 12, earlyTerminationFee: { dollars: 150, perMonthRemaining: false }, labelAvg: { k500: 1, k1000: 1, k2000: 1 }, notes: [],
};

describe("signupUrl", () => {
  it("keeps an https enroll link as it is", () => {
    expect(signupUrl({ enrollUrl: "https://join.abundanceenergy.com/signup?ref=ptc", website: "www.abundanceenergy.com" })).toBe("https://join.abundanceenergy.com/signup?ref=ptc");
  });
  it("upgrades an http enroll link to https", () => {
    expect(signupUrl({ enrollUrl: "http://portal.truepower.com/signup?ref=ptc", website: "" })).toBe("https://portal.truepower.com/signup?ref=ptc");
  });
  it("falls back to the website, then to Power to Choose", () => {
    expect(signupUrl({ enrollUrl: "", website: "www.example-power.com" })).toBe("https://www.example-power.com/");
    expect(signupUrl({ enrollUrl: "not a link", website: null })).toBe(PTC_HOME);
    expect(signupUrl({})).toBe(PTC_HOME);
  });
  it("gives a real https URL for every plan in the data", () => {
    for (const p of plans) {
      const u = new URL(signupUrl(p.meta));
      expect(u.protocol).toBe("https:");
      expect(u.hostname).toContain(".");
    }
  });
});

describe("clipText", () => {
  it("names the plan, the provider and the Power to Choose id", () => {
    expect(clipText({ id: "123", provider: "Acme", planName: "Saver 12" })).toBe("Saver 12 — Acme — Power to Choose plan ID: 123");
    expect(clipText({ id: "123", provider: "Acme", planName: "Saver 12" }, "es")).toContain("ID del plan en Power to Choose: 123");
  });
});

describe("contractEnd", () => {
  it("adds calendar months and clamps to the month's last day", () => {
    expect(contractEnd(new Date("2026-12-20T18:00:00Z"), 12).toISOString().slice(0, 10)).toBe("2027-12-20");
    expect(contractEnd(new Date("2027-01-31T18:00:00Z"), 1).toISOString().slice(0, 10)).toBe("2027-02-28");
    expect(contractEnd(new Date("2026-12-20T18:00:00Z"), 0).toISOString().slice(0, 10)).toBe("2027-01-20");
    // 9 PM in Texas on Dec 20 is already Dec 21 in UTC; the contract still starts on the Texas day
    expect(contractEnd(new Date("2026-12-21T03:00:00Z"), 12).toISOString().slice(0, 10)).toBe("2027-12-20");
  });
});

describe("feeLine", () => {
  it("reads flat, per-month and no fee", () => {
    expect(feeLine(base)).toBe("Leaving early costs $150.");
    expect(feeLine({ ...base, earlyTerminationFee: { dollars: 20, perMonthRemaining: true } })).toBe("Leaving early costs $20 for each month left on the contract.");
    expect(feeLine({ ...base, earlyTerminationFee: { dollars: 0, perMonthRemaining: false } })).toBe("No early-cancel fee.");
    expect(feeLine(base, "es")).toBe("Cancelar antes cuesta $150.");
  });
});

describe("trapLines", () => {
  it("says so when a label has no traps", () => {
    expect(trapLines(base)).toEqual(["No usage traps on its label: the price per kWh doesn't jump at any usage level."]);
  });
  it("names every trap with the label's own numbers", () => {
    const p: PlanPricing = {
      ...base,
      credits: [{ minKwh: 1000, maxKwh: null, dollars: 125, label: "Usage credit", conditional: false }, { minKwh: 0, maxKwh: null, dollars: 5, label: "Autopay", conditional: true }],
      usageFees: [{ belowKwh: 500, dollars: 9.95, label: "Min use" }],
      energyTiers: [{ fromKwh: 0, cents: 9 }, { fromKwh: 1000, cents: 14 }],
    };
    const t = trapLines(p);
    expect(t).toContain("Its $125 bill credit only comes in months you use 1,000 kWh or more. Miss it and that bill is $125 higher.");
    expect(t).toContain("It charges $9.95 in any month you use under 500 kWh.");
    expect(t.some((x) => x.includes("$5 discount (\"Autopay\")"))).toBe(true);
    expect(t).toContain("Power past 1,000 kWh costs 14.0¢ instead of 9.0¢.");
    expect(trapLines(p, "es")).toHaveLength(t.length);
  });
});

describe("kitIcs", () => {
  const rec = plans.find((p) => p.pricing && p.check.status === "verified" && p.pricing.credits.some((c) => !c.conditional && c.minKwh > 0))!;
  const now = new Date("2026-12-20T18:00:00Z");
  const { ics, end, filename } = kitIcs({ plan: { id: rec.meta.id, provider: rec.meta.provider, planName: rec.meta.planName }, pricing: rec.pricing!, now, siteUrl: "https://getwattch.vercel.app/", eflUrl: rec.meta.eflUrl });
  const unfolded = ics.replace(/\r\n /g, "");
  it("is a valid calendar: CRLF lines of at most 75 octets, one event, balanced BEGIN/END", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    for (const k of ["VCALENDAR", "VEVENT", "VALARM"]) expect(ics.split(`BEGIN:${k}`).length).toBe(ics.split(`END:${k}`).length);
    expect(ics).not.toMatch(/[^\r]\n/);
  });
  it("a month-to-month plan's reminder comes about a month later and never says the contract ends", () => {
    for (const lang of ["en", "es"] as const) {
      const text = kitIcs({ plan: { id: "619", provider: "A", planName: "Plain" }, pricing: { ...base, termMonths: 0 }, now, siteUrl: "https://getwattch.vercel.app/", lang }).ics.replace(/\r\n /g, "");
      expect(text).toContain("DTSTART;VALUE=DATE:20270121");
      expect(text).toMatch(/month to month|mes a mes/);
      expect(text).not.toMatch(/\bends\b|termina/);
    }
  });
  it("lands 30 days before the contract would end and lists the traps", () => {
    const remind = new Date(end.getTime() - 30 * 86400000).toISOString().slice(0, 10).replace(/-/g, "");
    expect(unfolded).toContain(`DTSTART;VALUE=DATE:${remind}`);
    expect(unfolded).toContain("SUMMARY:Shop again");
    expect(unfolded).toContain("bill credit only comes in months you use");
    expect(unfolded).toContain("Early-cancel fee:");
    expect(filename).toBe(`wattch-shop-again-${rec.meta.id}.ics`);
  });
});
