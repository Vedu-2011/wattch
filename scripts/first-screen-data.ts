/**
 * Prints (as JSON) the numbers the first-screen e2e check expects, from the same code + data files the home page uses:
 * the plan with the lowest advertised price at the headline usage, its real ¢/kWh, its sticker, and the gap to the best plan.
 * Used by scripts/first-screen.mjs so no number in that check is typed by hand.
 */
import { readFileSync } from "node:fs";
import { HEADLINE_OPTS, headline, toClientPlan } from "../src/lib/headline";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import type { PlanRecord } from "../src/lib/plans/schema";
import { words } from "../src/lib/i18n";
import { lockedCompare } from "../src/lib/rank";
import { SWITCH_WORDS } from "../src/lib/switchWords";

const out: Record<string, unknown> = { button: { en: SWITCH_WORDS.en.button, es: SWITCH_WORDS.es.button } };
for (const area of Object.keys(AREAS) as Area[]) {
  const snap = JSON.parse(readFileSync(AREAS[area].dataFile, "utf8")) as { plans: PlanRecord[] };
  const plans = snap.plans.map(toClientPlan);
  const h = headline(plans, area);
  if (!h.pick) throw new Error(`no headline pick for ${area}`);
  // the honesty line the result card must show when the best plan is under 12 months (null when it lasts a year)
  const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
  const short = lockedCompare(plans, h.kwh, { ...HEADLINE_OPTS, area });
  const line = (lang: "en" | "es", save: string | null) => short && words(lang, area).shortTerm(short.term, save, short.gap >= 1 ? usd(short.gap) : null, short.tied).trim();
  out[area] = {
    note: { en: line("en", usd(h.gap)), es: line("es", usd(h.gap)) },
    shopNote: { en: line("en", null), es: line("es", null) },
    kwh: h.kwh, id: h.pick.plan.id, planName: h.pick.plan.planName, provider: h.pick.plan.provider,
    cents: h.pick.avgCents.toFixed(1), sticker: h.pick.plan.ptc.k1000.toFixed(1), gap: Math.round(h.gap),
  };
}
console.log(JSON.stringify(out));
