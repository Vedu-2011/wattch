import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import study from "../../../data/study/fixed-fee.json";
import { FixedFeeNote } from "@/app/how/FixedFeeNote";
import { annualCost } from "@/lib/bill";
import { LABEL_SUMMARY } from "@/lib/labelWords";
import { AREAS } from "@/lib/plans/ptc";
import type { PlanPricing, PlanRecord } from "@/lib/plans/schema";
import { yearFor } from "@/lib/rank";
import { type FixedFeeArea, fixedFeeArea, STUDY_KWH, zeroCentBlock } from "./fixedFee";

const saved = study.areas as FixedFeeArea[];
const snapOf = (a: FixedFeeArea) => JSON.parse(readFileSync(AREAS[a.area].dataFile, "utf8")) as { builtAt: string; plans: PlanRecord[] };

const base: PlanPricing = {
  baseChargeDollars: 50, energyTiers: [{ fromKwh: 0, cents: 0 }, { fromKwh: 150, cents: 20 }], tduCentsPerKwh: 5, tduMonthlyDollars: 5,
  credits: [], usageFees: [], amortizedFees: [], touPeriods: [], termMonths: 12, earlyTerminationFee: { dollars: 0, perMonthRemaining: false },
  labelAvg: { k500: 0, k1000: 0, k2000: 0 }, notes: [],
};

describe("zero-cent plans with a monthly fee", () => {
  it("finds the shape: a fee, then 0¢ up to a limit", () => {
    expect(zeroCentBlock(base)).toEqual({ feeDollars: 50, includedKwh: 150, overCents: 20 });
    expect(zeroCentBlock({ ...base, energyTiers: [{ fromKwh: 150, cents: 20 }] })?.includedKwh).toBe(150);
    expect(zeroCentBlock({ ...base, energyTiers: [{ fromKwh: 0, cents: 0 }] })).toEqual({ feeDollars: 50, includedKwh: null, overCents: null });
  });
  it("leaves out normal plans, plans with no fee, and free-hours plans", () => {
    expect(zeroCentBlock({ ...base, energyTiers: [{ fromKwh: 0, cents: 9 }] })).toBeNull();
    expect(zeroCentBlock({ ...base, baseChargeDollars: 0 })).toBeNull();
    expect(zeroCentBlock({ ...base, touPeriods: [{ label: "nights", share: 0.35, cents: 0 }] })).toBeNull();
  });
  it("data/study/fixed-fee.json is what the plan data gives now (stale? run: npx tsx scripts/fixed-fee-check.ts)", () => {
    expect(saved.map((a) => a.area)).toEqual(Object.keys(AREAS));
    for (const a of saved) expect(fixedFeeArea(a.area, snapOf(a))).toEqual(a);
  });
  it("each yearly cost is the bill engine's, over that area's real seasons", () => {
    for (const a of saved) for (const p of a.found) {
      const pricing = snapOf(a).plans.find((r) => r.meta.id === p.id)!.pricing!;
      if (p.years.length) expect(p.years.map((y) => y.kwh)).toEqual([...STUDY_KWH]);
      for (const y of p.years) expect(y.annual).toBe(annualCost(pricing, yearFor(y.kwh, true, a.area)));
    }
  });
  it("the /how note shows the file's numbers in both languages, and nothing when there are no such plans", () => {
    for (const lang of ["en", "es"] as const) {
      const html = renderToStaticMarkup(createElement(FixedFeeNote, { lang }));
      for (const a of saved) for (const p of a.found) for (const y of p.years) {
        expect(html).toContain(`$${Math.round(y.annual).toLocaleString("en-US")}`);
        expect(html).toContain(`$${Math.round(y.overBest).toLocaleString("en-US")}`);
        if (y.best.termMonths < 12 && y.overBestLocked) expect(html).toContain(`$${Math.round(y.overBestLocked).toLocaleString("en-US")} ${lang === "en" ? "more a year at" : "más al año con"} ${y.kwh.toLocaleString("en-US")} kWh`);
      }
      expect(html).toContain(lang === "en" ? "before taxes" : "antes de impuestos");
      expect(renderToStaticMarkup(createElement(FixedFeeNote, { lang, areas: saved.map((a) => ({ ...a, found: [] })) }))).toBe("");
    }
  });
});

describe("'the label is a summary' line", () => {
  it("says it in English and Spanish", () => {
    expect(LABEL_SUMMARY.en).toBe("The facts label is a summary. The full contract (Terms of Service) can add fees or rules the label does not show, so read it before you sign.");
    expect(LABEL_SUMMARY.es).toMatch(/resumen.*contrato completo.*antes de firmar/);
  });
  it("is on /how and on the plan page, in the page's own language", () => {
    for (const file of ["src/app/how/page.tsx", "src/app/plan/[id]/page.tsx"]) expect(readFileSync(file, "utf8"), file).toContain("{LABEL_SUMMARY[lang]}");
  });
});
