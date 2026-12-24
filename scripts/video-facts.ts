/**
 * The figures the demo script says out loud that headline.ts does not print: the "Price locked 12+ months" gap (scene 6),
 * the "Already on a plan?" switch answer for Simple Saver 3 with 6 months left (scene 9), and that plan's own place.
 * Same functions the pages use. Run: npx tsx scripts/video-facts.ts   (read-only, free)
 */
import { readFileSync } from "node:fs";
import { toClientPlan, HEADLINE_KWH, HEADLINE_OPTS } from "../src/lib/headline";
import { reveal } from "../src/lib/rank";
import { annualCost } from "../src/lib/bill";
import { switchMath } from "../src/lib/switching";

const CITIES = [
  { name: "Houston", file: "data/plans.json", area: "houston" as const, scene9: "33633" },
  { name: "Dallas–Fort Worth", file: "data/plans-dallas.json", area: "dallas" as const, scene9: "33364" },
];

for (const c of CITIES) {
  const plans = JSON.parse(readFileSync(c.file, "utf8")).plans.map(toClientPlan);
  const opts = { ...HEADLINE_OPTS, area: c.area };
  const all = reveal(plans, HEADLINE_KWH, opts);
  const locked = reveal(plans, HEADLINE_KWH, { ...opts, minTermMonths: 12 });
  console.log(`\n=== ${c.name}`);
  console.log(`headline: #${all.pickRank} of ${all.ranked.length}, gap $${all.gap} (${all.pick?.plan.provider} ${all.pick?.plan.planName})`);
  console.log(
    `scene 6 "Price locked 12+ months": gap $${locked.gap}, #${locked.pickRank} of ${locked.ranked.length} (lowest advertised price among them: ${locked.pick?.plan.provider} ${locked.pick?.plan.planName})`,
  );
  const cur = plans.find((p: { id: string }) => p.id === c.scene9);
  if (!cur || !all.best) {
    console.log(`scene 9 plan ${c.scene9}: not in this city's data`);
    continue;
  }
  const annual = annualCost(cur.pricing, all.best.months, { includeConditional: true });
  const m = switchMath(annual, all.best.annual, cur.pricing, 6);
  const at = all.ranked.findIndex((r) => r.plan.id === cur.id) + 1;
  console.log(
    `scene 9 ${cur.planName} (${cur.id}), 6 months left: paying $${m.extraPerYear} a year more, leaving costs $${m.fee}, pays back in ${m.paybackMonths} months, verdict ${m.verdict}; ranks #${at} of ${all.ranked.length}`,
  );
}
