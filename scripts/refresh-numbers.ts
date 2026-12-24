/**
 * Every number the refresh write-up quotes, from the data files, in one place (no hand-typed numbers).
 * Usage: npx tsx scripts/refresh-numbers.ts                              → current data/ files
 *        npx tsx scripts/refresh-numbers.ts --archive data/archive/2026-11-16   → an older snapshot (plans.json, plans-dallas.json)
 * Reuses heroStats (the home page's own counts) and headline() so it cannot drift from the app.
 */
import { readFileSync } from "node:fs";
import { HEADLINE_KWH, headline, toClientPlan } from "../src/lib/headline";
import { heroStats } from "../src/lib/hero";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import type { PlanRecord } from "../src/lib/plans/schema";
import { rank, rankable, traps } from "../src/lib/rank";

const args = process.argv.slice(2);
const dir = args.includes("--archive") ? args[args.indexOf("--archive") + 1] : null;
const file = (area: Area) => (dir ? `${dir}/${AREAS[area].dataFile.split("/").pop()}` : AREAS[area].dataFile);

for (const area of Object.keys(AREAS) as Area[]) {
  const snap = JSON.parse(readFileSync(file(area), "utf8")) as { builtAt: string; counts: Record<string, number>; plans: PlanRecord[] };
  const plans = snap.plans.map(toClientPlan);
  const h = headline(plans, area);
  const hs = heroStats(plans, HEADLINE_KWH, 5, "en", area);
  console.log(`\n=== ${AREAS[area].city} · ${file(area)} · built ${snap.builtAt}`);
  console.log(`listed ${snap.plans.length} · counts ${JSON.stringify(snap.counts)} · read ${hs.read} · ranked ${rankable(plans).length} · with a usage trap ${hs.withTrap}`);
  console.log(`headline @${HEADLINE_KWH}: best ${h.best?.plan.provider} — ${h.best?.plan.planName} $${h.best?.annual}/yr`);
  console.log(`  lowest advertised${h.tied ? " (tied)" : ""} ${h.pick?.plan.provider} — ${h.pick?.plan.planName} (ptc ${h.pick?.plan.ptc.k1000}¢ at 1,000 kWh) ranks #${h.pickRank} of ${h.ranked.length}, $${h.pick?.annual}/yr, avg ${h.pick?.avgCents}¢, gap $${Math.round(h.gap)}/yr`);
  console.log(`  top trap cards: ${hs.cards.map((c) => `${c.provider} ${c.planName} (sticker ${c.sticker}¢ → real ${c.real.toFixed(1)}¢, +$${c.over})`).join(" | ")}`);
  const kinds: Record<string, number> = {};
  for (const p of rankable(plans)) for (const k of new Set(traps(p.pricing!).map((t) => t.key))) kinds[k] = (kinds[k] ?? 0) + 1;
  console.log(`  catches by kind (ranked plans; a plan can have several): ${JSON.stringify(kinds)}`);
  for (const p of plans.filter((x) => /GridPlus 12/.test(x.planName))) {
    const r = p.pricing ? rank([p], HEADLINE_KWH, { area })[0] : undefined;
    console.log(`  GridPlus 12 (${p.id}): ptc ${p.ptc.k1000}¢ · ${r ? `read; real avg ${r.avgCents.toFixed(1)}¢ · $${r.annual}/yr` : "NOT RANKED/UNREAD"}`);
  }
}
