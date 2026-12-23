/** Plain math for the accuracy study. No AI, no I/O: tested in stats.test.ts. */
import type { PlanPricing } from "@/lib/plans/schema";

/** 95% Wilson score interval for k successes out of n. Returned as fractions (0..1). */
export function wilson(k: number, n: number, z = 1.959964): { low: number; high: number } {
  if (n === 0) return { low: 0, high: 0 };
  const p = k / n, z2 = z * z;
  const mid = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { low: Math.max(0, mid - half), high: Math.min(1, mid + half) };
}

/** Small seeded random generator (mulberry32) so the spot-check sample can be rebuilt exactly. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates with the seeded generator; returns a new array. */
export function sample<T>(items: readonly T[], n: number, seed: number): T[] {
  const out = [...items];
  const rnd = seeded(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, n);
}

const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

/** The fields compared run to run. Each value is a stable string so "same" means exactly the same reading. */
export const FIELDS = {
  energyCharge: (p: PlanPricing) => JSON.stringify(p.energyTiers.map((t) => [t.fromKwh, r4(t.cents)])),
  baseCharge: (p: PlanPricing) => String(r4(p.baseChargeDollars)),
  credits: (p: PlanPricing) =>
    JSON.stringify(p.credits.map((c) => [c.minKwh, c.maxKwh, r4(c.dollars), c.conditional]).sort((a, b) => Number(a[0]) - Number(b[0]))),
  tduCharges: (p: PlanPricing) => `${r4(p.tduCentsPerKwh)}|${r4(p.tduMonthlyDollars)}`,
  contractLength: (p: PlanPricing) => String(p.termMonths),
  earlyExitFee: (p: PlanPricing) => `${r4(p.earlyTerminationFee.dollars)}|${p.earlyTerminationFee.perMonthRemaining}`,
} as const;
export type FieldName = keyof typeof FIELDS;

/** Thresholds (kWh) where a monthly usage credit starts, as the reader saw them (unconditional credits only). */
export const creditThresholds = (p: PlanPricing) => p.credits.filter((c) => !c.conditional && c.minKwh > 0).map((c) => c.minKwh).sort((a, b) => a - b);

const num = (s: string) => Number(s.replace(/,/g, ""));

/** Contract length in months, found in the label text by code. null = code couldn't find it. */
export function textTerm(text: string): number | null {
  const flat = text.replace(/\s+/g, " ");
  const pats = [
    /(?:contract|agreement)\s*(?:term|length|period)\??[^0-9$]{0,60}?(\d{1,2})\s*-?\s*mo(?:nth)?s?\b/i,
    /(?:contract|agreement)\s*(?:term|length|period)\??[^0-9$]{0,60}?(\d{1,2})\s*-?\s*month/i,
    /term\s*(?:length|of\s*(?:the\s*)?(?:contract|agreement|service))\??[^0-9$]{0,60}?(\d{1,2})\s*-?\s*month/i,
    /(\d{1,2})\s*-?\s*month(?:s|\(s\))?\s*(?:fixed|contract|term|agreement)/i,
  ];
  for (const re of pats) {
    const m = flat.match(re);
    if (m) return Number(m[1]);
  }
  if (/month[- ]to[- ]month/i.test(flat)) return 0;
  return null;
}

/** Early-exit fee found in the label text by code. null = code couldn't find it. */
export function textFee(text: string): { dollars: number; perMonthRemaining: boolean } | null {
  const flat = text.replace(/\s+/g, " ");
  // after the amount, labels may add "(twenty dollars)" or "early termination fee" before "per / for each (whole) month"
  const tail = String.raw`\s*(?:\([^)]{0,40}\)\s*)?(?:(?:early\s*)?(?:termination|cancellation)\s*fee\s*)?`;
  const perMonth = flat.match(new RegExp(String.raw`(?:termination|cancellation)\s*fee[^$]{0,200}?\$\s?(\d[\d,]*(?:\.\d{1,2})?)` + tail + String.raw`(?:per|for\s*each|x|times|multiplied\s*by(?:\s*the\s*number\s*of)?)\s*(?:each\s*)?(?:full\s*|whole\s*)?(?:remaining\s*)?(?:month|billing)`, "i"))
    ?? flat.match(new RegExp(String.raw`\$\s?(\d[\d,]*(?:\.\d{1,2})?)` + tail + String.raw`(?:per|for\s*each|x|times)\s*(?:each\s*)?(?:full\s*|whole\s*)?(?:remaining|month(?:s)?\s*remaining)`, "i"));
  if (perMonth) return { dollars: num(perMonth[1]), perMonthRemaining: true };
  const fee = flat.match(/(?:early\s*)?(?:termination|cancellation)\s*fee\s*(?:\(ETF\))?\s*(?:is|of|:|=|-)?\s*\$\s?(\d[\d,]*(?:\.\d{1,2})?)/i)
    ?? flat.match(/(?:termination|cancellation)\s*fee[^$]{0,160}?\$\s?(\d[\d,]*(?:\.\d{1,2})?)/i);
  if (fee) return { dollars: num(fee[1]), perMonthRemaining: false };
  if (/(?:termination|cancellation)\s*fee[^.?]{0,120}\?\s*No\b/i.test(flat) || /(?:no|none|\$0(?:\.00)?)\s*(?:early\s*)?(?:termination|cancellation)\s*fee/i.test(flat)
    || /(?:termination|cancellation)\s*fee\s*:?\s*(?:none|n\/a)/i.test(flat)) return { dollars: 0, perMonthRemaining: false };
  return null;
}

/** Every kWh amount printed near the word "credit" in the label text. */
export function textCreditKwh(text: string): number[] {
  const flat = text.replace(/\s+/g, " ");
  const out = new Set<number>();
  for (const m of flat.matchAll(/credit/gi)) {
    const win = flat.slice(Math.max(0, m.index! - 200), m.index! + 250);
    // only kWh amounts tied to a usage condition, so the 500/1,000/2,000 average-price table never counts
    const n = String.raw`(\d{1,2},\d{3}|\d{3,4})\s*kWh`;
    const before = new RegExp(String.raw`(?:>=|≥|=>|>|<=|≤|<|greater\s*than|more\s*than|at\s*least|exceeds?|exceeding|over|above|less\s*than|below|under|up\s*to)\s*(?:or\s*equal\s*to\s*)?` + n, "gi");
    const after = new RegExp(n + String.raw`\s*(?:or\s*(?:more|greater|above|higher|less|fewer|below)|and\s*(?:above|over|up))`, "gi");
    for (const k of win.matchAll(before)) out.add(num(k[1]));
    for (const k of win.matchAll(after)) out.add(num(k[1]));
  }
  return [...out].sort((a, b) => a - b);
}
