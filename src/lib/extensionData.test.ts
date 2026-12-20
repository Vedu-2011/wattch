import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extensionData, extensionPlansJs } from "./extensionData.node";
import { HEADLINE_KWH, toClientPlan } from "./headline";
import { parseSnapshot } from "./plans/snapshot";
import { hasCliff, rank, rankable, traps } from "./rank";
import raw from "../../data/plans.json";
import rawDallas from "../../data/plans-dallas.json";

type Bill = { trueMonthly: (p: unknown, kwh: number, shape: number[]) => { annual: number; monthly: number; avgCents: number } };
const root = join(__dirname, "..", "..");
// extension/bill.js is a classic script that sets globalThis.WattchBill; run it the same way here.
const load = (file: string, name: string) => {
  const g: Record<string, unknown> = {};
  new Function("globalThis", readFileSync(join(root, file), "utf8"))(g);
  return g[name];
};
const BILL = load("extension/bill.js", "WattchBill") as Bill;
const areas = { houston: parseSnapshot(raw).plans.map(toClientPlan), dallas: parseSnapshot(rawDallas).plans.map(toClientPlan) };
const data = extensionData();

describe("extension data (/api/plans.json + extension/plans.js)", () => {
  it("extension/plans.js is up to date with data/ (run npx tsx scripts/extension-data.ts if this fails)", () => {
    expect(readFileSync(join(root, "extension/plans.js"), "utf8")).toBe(extensionPlansJs());
  });

  it("has every plan in both areas, keyed by Power to Choose's ID", () => {
    expect(Object.keys(data.plans)).toHaveLength(areas.houston.length + areas.dallas.length);
    expect(data.plans[areas.dallas[0].id].area).toBe("dallas");
    expect(data.defaultKwh).toBe(HEADLINE_KWH);
    expect(data.site).toMatch(/^https:\/\//);
  });

  it("prices exactly the plans the site ranks; the rest say why", () => {
    for (const [area, plans] of Object.entries(areas)) {
      const ranked = new Set(rankable(plans).map((p) => p.id));
      for (const p of plans) {
        const e = data.plans[p.id];
        expect(e.area).toBe(area);
        expect(e.pricing !== null).toBe(ranked.has(p.id));
        expect(e.why === null).toBe(ranked.has(p.id));
      }
    }
  });

  it("flags a usage trap on exactly the plans with a credit cliff, minimum-use fee or price cliff", () => {
    for (const plans of Object.values(areas)) {
      for (const p of plans) {
        if (!p.pricing) continue;
        const want = traps(p.pricing).some((t) => ["credit", "minfee", "cliff"].includes(t.key));
        expect(data.plans[p.id].traps.length > 0).toBe(want);
        if (hasCliff(p.pricing)) expect(data.plans[p.id].traps.length).toBeGreaterThan(0);
      }
    }
  });

  it("carries no label notes or printed averages (bill numbers only)", () => {
    const s = JSON.stringify(data);
    expect(s).not.toContain('"notes"');
    expect(s).not.toContain('"labelAvg"');
  });
});

describe("extension/bill.js gives the site's numbers", () => {
  for (const area of ["houston", "dallas"] as const) {
    for (const kwh of [300, 777, 1000, 1100, 1999, 2500]) {
      it(`${area} at ${kwh} kWh: same yearly + monthly cost and real ¢ for every ranked plan`, () => {
        const site = rank(areas[area], kwh, { area });
        expect(site.length).toBeGreaterThan(50);
        for (const r of site) {
          const ext = BILL.trueMonthly(data.plans[r.plan.id].pricing, kwh, data.shapes[area]);
          expect(ext.annual).toBe(r.annual);
          expect(ext.monthly).toBe(r.monthly);
          expect(ext.avgCents).toBe(r.avgCents);
        }
      });
    }
  }
});
