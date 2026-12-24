/**
 * Free: what the lowest advertised price on Power to Choose's DEFAULT page costs over a year, next to the full-list
 * headline. Same functions as the site (src/lib/defaultPage.ts, src/lib/headline.ts).
 *   npx tsx scripts/default-page.ts
 */
import { readFileSync } from "node:fs";
import { defaultPageGap } from "../src/lib/defaultPage";
import { headline, toClientPlan } from "../src/lib/headline";
import type { Area } from "../src/lib/plans/ptc";
import type { PlanRecord } from "../src/lib/plans/schema";

const FILES: [Area, string][] = [["houston", "data/plans.json"], ["dallas", "data/plans-dallas.json"]];

for (const [area, file] of FILES) {
  const plans = (JSON.parse(readFileSync(file, "utf8")).plans as PlanRecord[]).map(toClientPlan);
  const h = headline(plans, area);
  const d = defaultPageGap(plans, area);
  console.log(`\n${area}: best ${h.best?.plan.planName} $${h.best?.annual.toFixed(2)} · full list lowest ${h.pick?.plan.ptc.k1000}¢ ${h.pick?.plan.planName} +$${h.gap.toFixed(2)}`);
  if (!d) {
    console.log("  no plan passes the default filter");
    continue;
  }
  console.log(`  default page: lowest ${d.cents}¢, ${d.lowest.length} plan(s), at most +$${d.mostOver.toFixed(2)} a year`);
  for (const r of d.lowest) console.log(`    #${h.ranked.findIndex((x) => x.plan.id === r.plan.id) + 1} ${r.plan.provider} · ${r.plan.planName} $${r.annual.toFixed(2)} (+$${(r.annual - h.best!.annual).toFixed(2)})`);
}
