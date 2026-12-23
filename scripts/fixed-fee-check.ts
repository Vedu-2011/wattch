/**
 * Zero-cent plans with a fixed monthly fee, priced over a real year at 600 / 1,100 / 2,100 kWh a month.
 * Writes data/study/fixed-fee.json (what /how shows) and data/study/fixed-fee.md (plain summary). No AI calls, no spend.
 * Run it again after every data refresh; fixedFee.test.ts fails until you do.
 * Usage: npx tsx scripts/fixed-fee-check.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import type { PlanRecord } from "../src/lib/plans/schema";
import { fixedFeeArea } from "../src/lib/study/fixedFee";

const k = (n: number) => n.toLocaleString("en-US");
const usd = (n: number) => `$${k(Math.round(n))}`;

const areas = (Object.keys(AREAS) as Area[]).map((a) =>
  fixedFeeArea(a, JSON.parse(readFileSync(AREAS[a].dataFile, "utf8")) as { builtAt: string; plans: PlanRecord[] }));
writeFileSync("data/study/fixed-fee.json", JSON.stringify({ areas }, null, 1) + "\n");

const md = ["# Zero-cent plans with a fixed monthly fee", "", "Made by scripts/fixed-fee-check.ts from the plan data. Prices before taxes, autopay discounts counted, each area's real seasons."];
for (const a of areas) {
  md.push("", `## ${a.city} (read ${a.builtAt.slice(0, 10)})`, "");
  md.push(`${a.found.length} of the ${a.withPrices} plans with readable prices (${a.listed} listed; ${a.listed - a.withPrices} could not be read, so they could not be checked).`);
  for (const p of a.found) {
    const covers = p.includedKwh === null ? "all energy" : `the first ${k(p.includedKwh)} kWh, then ${p.overCents}¢ per kWh`;
    md.push("", `**${p.planName}**, ${p.provider} (plan ${p.id}, ${p.status}, ${p.termMonths} months): $${p.feeDollars} a month covers ${covers}.`, "");
    if (!p.years.length) {
      md.push("Not ranked, so no yearly cost.");
      continue;
    }
    md.push("| Average kWh a month | A year | Per kWh | Place | Over the cheapest plan | Over the cheapest 12+ month plan | Months over the limit | Cheapest plan |");
    md.push("|---|---|---|---|---|---|---|---|");
    for (const y of p.years) {
      const locked = y.overBestLocked === null ? "none" : usd(y.overBestLocked);
      md.push(`| ${k(y.kwh)} | ${usd(y.annual)} | ${y.avgCents}¢ | ${y.place} of ${y.of} | ${usd(y.overBest)} | ${locked} | ${y.monthsOver} | ${y.best.planName}, ${y.best.provider}, ${y.best.termMonths} mo, ${usd(y.best.annual)} |`);
    }
  }
}
const text = md.join("\n") + "\n";
writeFileSync("data/study/fixed-fee.md", text);
console.log(text);
