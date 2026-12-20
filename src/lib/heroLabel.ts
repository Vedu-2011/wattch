import type { Area } from "@/lib/plans/ptc";
import { AREAS } from "@/lib/plans/ptc";
import { type ClientPlan, rank } from "@/lib/rank";

/** One printed line of the facts label: what it's called, what it charges, and whether it's the line that costs you. */
export type LabelRow = { name: string; value: string; hot: boolean };

/** The home hero's label: built only from the plan's read pricing + its own label text. Nothing typed by hand. */
export type HeroLabel = {
  id: string; planName: string; provider: string; utility: string;
  avg: { k500: number; k1000: number; k2000: number };
  rows: LabelRow[];
  /** the costly line exactly as the label prints it, when the reader's text has it */
  quote: string | null;
  months: number[]; line: number | null;
};

const cents = (c: number) => `${c}¢ per kWh`;
const dollars = (d: number) => `$${Number.isInteger(d) ? d : d.toFixed(2)}`;
const kwh = (n: number) => n.toLocaleString("en-US");

/** The label's price lines in the order an EFL prints them; the trap (a usage credit or a minimum-usage fee) is hot. */
export function labelRows(p: NonNullable<ClientPlan["pricing"]>, utility: string): LabelRow[] {
  const rows: LabelRow[] = [];
  p.energyTiers.forEach((t) => rows.push({
    name: p.energyTiers.length > 1 ? `Energy charge from ${kwh(t.fromKwh)} kWh` : "Energy charge", value: cents(t.cents), hot: false,
  }));
  rows.push({ name: "Base monthly charge", value: dollars(p.baseChargeDollars), hot: false });
  for (const f of p.usageFees) rows.push({ name: f.label, value: `${dollars(f.dollars)} if usage < ${kwh(f.belowKwh)} kWh`, hot: true });
  for (const c of p.credits) {
    const when = c.maxKwh !== null ? `${kwh(c.minKwh)}–${kwh(c.maxKwh)} kWh` : `≥ ${kwh(c.minKwh)} kWh`;
    rows.push({ name: c.label, value: c.minKwh > 0 ? `−${dollars(c.dollars)} only if usage ${when}` : `−${dollars(c.dollars)}`, hot: !c.conditional && c.minKwh > 0 });
  }
  for (const f of p.amortizedFees) rows.push({ name: f.label, value: dollars(f.dollars), hot: false });
  rows.push({ name: `${utility} delivery`, value: `${dollars(p.tduMonthlyDollars)} per month`, hot: false });
  rows.push({ name: `${utility} delivery`, value: cents(p.tduCentsPerKwh), hot: false });
  return rows;
}

/** The label text's own line for the hot row (the line with its dollar amount and "kWh" on it), or null. */
export function costlyLine(text: string | null, p: NonNullable<ClientPlan["pricing"]>): string | null {
  if (!text) return null;
  const hot = p.credits.find((c) => !c.conditional && c.minKwh > 0)?.dollars ?? p.usageFees[0]?.dollars;
  if (hot === undefined) return null;
  const amount = new RegExp(`\\$ ?${String(hot).replace(".", "\\.")}(?![\\d])`);
  const line = text.split("\n").map((l) => l.trim()).find((l) => amount.test(l) && /kwh/i.test(l) && l.length <= 160);
  return line ?? null;
}

export function heroLabel(plans: ClientPlan[], id: string, usage: number, area: Area, text: string | null): HeroLabel | null {
  const r = rank(plans, usage, { area }).find((x) => x.plan.id === id);
  const p = r?.plan.pricing;
  if (!r || !p) return null;
  const { utility } = AREAS[area];
  const line = p.credits.filter((c) => !c.conditional && c.minKwh > 0).sort((a, b) => b.dollars - a.dollars)[0]?.minKwh
    ?? p.usageFees[0]?.belowKwh ?? null;
  return {
    id, planName: r.plan.planName, provider: r.plan.provider, utility,
    avg: p.labelAvg, rows: labelRows(p, utility), quote: costlyLine(text, p), months: r.months, line,
  };
}
