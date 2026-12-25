/**
 * Plain-prompt baseline: what if you just paste the label into an AI and ask?
 * One prompt, the same model as the app's reader, one call per label. This file holds the prompt, the rule that reads the
 * answer, and the scoring. They were committed BEFORE the first API call (docs/PLAIN-BASELINE.md names the commit).
 * Do not edit PROMPT, buildPrompt, readAnswer, REQUEST or the scoring after that commit.
 *
 * SCORING RULES
 * - Reference: annualCost() on the live pricing of each verified plan, for the site's default home (1,100 kWh a month on
 *   average, shaped like that city's year). It is Wattch's own engine, not a real bill.
 * - The answer is the number on the last "ANSWER:" line. No such number, zero, or a range = no usable answer.
 * - "Within 1%" and "within 5%" count over ALL labels asked, so no usable answer counts as a miss.
 * - Median dollar error is over the labels with a usable answer.
 * - Cheapest pick: the lowest usable answer among the plans src/lib/rank.ts ranks in that city. Its extra cost is that
 *   plan's reference cost minus the lowest reference cost. Ties go to the lower advertised price at 1,000 kWh, then at 500, then id.
 * - Also reported apart, chosen before the run: labels that do or do not print the delivery charge, and plans with or
 *   without a usage credit or minimum-use fee.
 */
import { annualCost } from "@/lib/bill";
import { HEADLINE_KWH, HEADLINE_OPTS, toClientPlan } from "@/lib/headline";
import type { Area } from "@/lib/plans/ptc";
import type { PlanRecord } from "@/lib/plans/schema";
import { hasCliff, rankable, yearFor } from "@/lib/rank";
import { READER_MODEL } from "@/lib/reader/parse";
import { wilson } from "./stats";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The whole prompt. {label} = the full saved label text, {months} = the 12 monthly kWh. No system prompt, no hints. */
export const PROMPT = `Here is the Electricity Facts Label for a Texas electricity plan:

{label}

A home uses this much electricity each month:
{months}

What would this home pay for the year? End with ANSWER: $<number>`;

export function buildPrompt(label: string, months: readonly number[]): string {
  const list = months.map((kwh, i) => `${MONTH_NAMES[i]}: ${kwh} kWh`).join("\n");
  return PROMPT.replace("{months}", () => list).replace("{label}", () => label.trim());
}

/** Same model as the app. Everything else is the API's default (this model thinks by default); max_tokens only stops a runaway. */
export const REQUEST = { model: READER_MODEL, max_tokens: 16000 } as const;
/** Haiku 5.5 list price per million tokens, the same as scripts/study.ts. */
export const PRICE = { inputPerM: 0.1, outputPerM: 0.5 } as const;

/** The number on the last "ANSWER:" line, or null when there is no single positive number there. */
export function readAnswer(reply: string): number | null {
  const all = [...reply.matchAll(/ANSWER\s*:([^\n]*)/gi)];
  if (!all.length) return null;
  const line = all[all.length - 1][1].replace(/[*_`\\]/g, "").trim();
  const m = line.match(/^(?:~|≈|about|approximately)?\s*\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(.*)$/i);
  if (!m) return null;
  if (/^\s*(?:-|–|—|to)\s*\$?\s*\d/i.test(m[2])) return null;
  const v = Number(m[1].replace(/,/g, ""));
  return v > 0 ? v : null;
}

export type PlainReply = {
  text: string; stopReason: string | null; inputTokens: number; outputTokens: number; dollars: number;
  /** request sent → whole reply received, for the try that got a reply */
  ms: number;
  /** 1 unless earlier tries got no reply at all (network error, timeout, HTTP 429 or 5xx) */
  tries: number;
};

/** One plain call. Tries again only when no reply came back; a reply is never asked for twice. */
export async function askPlain(
  apiKey: string, label: string, months: readonly number[],
  opts: { fetchImpl?: typeof fetch; maxTries?: number; wait?: (ms: number) => Promise<void> } = {},
): Promise<PlainReply> {
  const { fetchImpl = fetch, maxTries = 5, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)) } = opts;
  const body = JSON.stringify({ ...REQUEST, messages: [{ role: "user", content: buildPrompt(label, months) }] });
  for (let tries = 1; ; tries++) {
    const t0 = performance.now();
    let res: Response, raw: string;
    try {
      res = await fetchImpl("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(300_000),
      });
      raw = await res.text();
    } catch (e) {
      if (tries >= maxTries) throw e;
      await wait(2000 * 2 ** tries);
      continue;
    }
    const ms = Math.round(performance.now() - t0);
    if (!res.ok) {
      if (tries < maxTries && (res.status === 429 || res.status >= 500)) { await wait(2000 * 2 ** tries); continue; }
      throw new Error(`Claude API ${res.status}: ${raw.slice(0, 200)}`);
    }
    const data = JSON.parse(raw) as { content: { type: string; text?: string }[]; stop_reason: string | null; usage: { input_tokens: number; output_tokens: number } };
    return {
      text: data.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n"),
      stopReason: data.stop_reason, inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens,
      dollars: (data.usage.input_tokens * PRICE.inputPerM + data.usage.output_tokens * PRICE.outputPerM) / 1e6,
      ms, tries,
    };
  }
}

/** What each verified plan is scored against. */
export type RefRow = {
  area: Area; id: string; provider: string; planName: string;
  /** Wattch's yearly cost for the default home, dollars */
  reference: number;
  /** 12 × 1,100 kWh × the label's own printed price at 1,000 kWh, dollars */
  flatRule: number;
  advertised: { k500: number; k1000: number };
  ranked: boolean; deliveryPrinted: boolean; cliff: boolean;
};

export const monthsFor = (area: Area) => yearFor(HEADLINE_KWH, HEADLINE_OPTS.seasons, area);

export function references(plans: PlanRecord[], area: Area): RefRow[] {
  const months = monthsFor(area);
  const ranked = new Set(rankable(plans.map(toClientPlan)).map((p) => p.id));
  return plans.filter((p) => p.check.status === "verified" && p.pricing).map((p) => ({
    area, id: p.meta.id, provider: p.meta.provider, planName: p.meta.planName,
    reference: annualCost(p.pricing!, months, { includeConditional: HEADLINE_OPTS.includeConditional }),
    flatRule: Math.round(12 * HEADLINE_KWH * p.pricing!.labelAvg.k1000) / 100,
    advertised: { k500: p.meta.ptc.k500, k1000: p.meta.ptc.k1000 },
    ranked: ranked.has(p.meta.id), deliveryPrinted: !p.check.tduFilled, cliff: hasCliff(p.pricing!),
  }));
}

export type Scored = RefRow & { answer: number | null };
export type Share = { k: number; n: number; rate: number; low: number; high: number };
export const share = (k: number, n: number): Share => ({ k, n, rate: n ? k / n : 0, ...wilson(k, n) });

export function median(values: readonly number[]): number | null {
  return percentile(values, 50);
}

/** Percentile with straight-line interpolation between the two nearest values (the 50th is the usual median). */
export function percentile(values: readonly number[], p: number): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const at = ((s.length - 1) * p) / 100, lo = Math.floor(at), hi = Math.ceil(at);
  return s[lo] + (s[hi] - s[lo]) * (at - lo);
}

export function within(row: Scored, fraction: number): boolean {
  return row.answer !== null && Math.abs(row.answer - row.reference) <= fraction * row.reference + 1e-9;
}

export function score(rows: readonly Scored[]) {
  const answered = rows.filter((r) => r.answer !== null);
  return {
    labels: rows.length,
    answered: share(answered.length, rows.length),
    within1: share(rows.filter((r) => within(r, 0.01)).length, rows.length),
    within5: share(rows.filter((r) => within(r, 0.05)).length, rows.length),
    medianDollarError: median(answered.map((r) => Math.abs(r.answer! - r.reference))),
    tooLow: answered.filter((r) => r.answer! < r.reference && !within(r, 0.01)).length,
    tooHigh: answered.filter((r) => r.answer! > r.reference && !within(r, 0.01)).length,
  };
}

/** The plan with the lowest value among the ranked plans of one city, and what picking it costs over the real cheapest. */
export function cheapestPick(rows: readonly Scored[], value: (r: Scored) => number | null) {
  const ranked = rows.filter((r) => r.ranked);
  if (new Set(ranked.map((r) => r.area)).size > 1) throw new Error("cheapestPick works on one city at a time");
  const usable = ranked.filter((r) => value(r) !== null).sort((a, b) =>
    value(a)! - value(b)! || a.advertised.k1000 - b.advertised.k1000 || a.advertised.k500 - b.advertised.k500 || a.id.localeCompare(b.id));
  if (!usable.length) return null;
  const pick = usable[0];
  const best = Math.min(...ranked.map((r) => r.reference));
  return {
    pick: { id: pick.id, provider: pick.provider, planName: pick.planName, reference: pick.reference, value: value(pick)! },
    tied: usable.filter((r) => value(r) === value(pick)).length,
    place: ranked.filter((r) => r.reference < pick.reference).length + 1,
    of: ranked.length, withValue: usable.length,
    extraPerYear: Math.round((pick.reference - best) * 100) / 100,
  };
}
