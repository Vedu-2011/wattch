import { MONTH_MIN } from "@/lib/months";
import type { Reading } from "./parse";
import { WINDOWS, type WindowId, dayOfWeek, daysInMonth, inWindow } from "./windows";

/**
 * What a meter file boils down to: your 12 months of kWh (January → December, the same shape as typed months) and, when
 * the file has times of day, the share of each month's kWh that fell in each window (0–1, to 0.001).
 * `shares` is null for a file with only daily readings: monthly totals are real, the time-of-day split is not known.
 */
export type MeterProfile = {
  months: number[];
  shares: Record<WindowId, number[]> | null;
  /** the 12 calendar months the numbers come from, "2025-12" → "2026-11" (not kept in the page link) */
  from?: string;
  to?: string;
};

export type ProfileResult =
  | { ok: true; profile: MeterProfile }
  | { ok: false; error: "short"; have: number }
  | { ok: false; error: "big" };

/** An interval file has to cover most of the day's hours for the day to count as complete (a clock change skips or repeats one). */
const MIN_HOURS_PER_DAY = 22;
const MONTH_MAX = 10000;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

type MonthBucket = { y: number; mo: number; kwh: number; days: Map<number, Set<number>>; inWin: number[] };

const ym = (y: number, mo: number) => y * 12 + (mo - 1);
const label = (n: number) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;

/** The newest 12 calendar months in a row that the file covers fully, summed. Never fills a gap. */
export function buildProfile(readings: Reading[], hasTime: boolean): ProfileResult {
  const buckets = new Map<number, MonthBucket>();
  for (const r of readings) {
    const key = ym(r.y, r.mo);
    let b = buckets.get(key);
    if (!b) { b = { y: r.y, mo: r.mo, kwh: 0, days: new Map(), inWin: WINDOWS.map(() => 0) }; buckets.set(key, b); }
    b.kwh += r.kwh;
    const hours = b.days.get(r.d) ?? new Set<number>();
    hours.add(r.h);
    b.days.set(r.d, hours);
    if (hasTime) {
      const dow = dayOfWeek(r.y, r.mo, r.d);
      WINDOWS.forEach((w, i) => { if (inWindow(w, dow, r.h)) b!.inWin[i] += r.kwh; });
    }
  }
  const complete = [...buckets.entries()]
    .filter(([, b]) => b.days.size === daysInMonth(b.y, b.mo) && (!hasTime || [...b.days.values()].every((h) => h.size >= MIN_HOURS_PER_DAY)))
    .map(([k]) => k)
    .sort((a, b) => a - b);
  const set = new Set(complete);
  const last = complete[complete.length - 1];
  const run = last === undefined ? 0 : Array.from({ length: 12 }, (_, i) => last - i).findIndex((k) => !set.has(k));
  const have = last === undefined ? 0 : run === -1 ? 12 : run;
  if (have < 12) {
    // count the longest full run anywhere, so the message is honest even when the newest month is partial
    let best = 0, cur = 0;
    for (let i = 0; i < complete.length; i++) {
      cur = i > 0 && complete[i] === complete[i - 1] + 1 ? cur + 1 : 1;
      best = Math.max(best, cur);
    }
    return { ok: false, error: "short", have: best };
  }
  const keys = Array.from({ length: 12 }, (_, i) => last - 11 + i);
  const months = new Array<number>(12).fill(0);
  const shares = hasTime ? Object.fromEntries(WINDOWS.map((w) => [w.id, new Array<number>(12).fill(0)])) as Record<WindowId, number[]> : null;
  for (const k of keys) {
    const b = buckets.get(k)!;
    const slot = b.mo - 1;
    months[slot] = Math.round(b.kwh);
    if (shares) WINDOWS.forEach((w, i) => { shares[w.id][slot] = b.kwh > 0 ? round3(b.inWin[i] / b.kwh) : 0; });
  }
  if (months.some((m) => m > MONTH_MAX)) return { ok: false, error: "big" };
  return { ok: true, profile: { months: months.map((m) => Math.max(MONTH_MIN, m)), shares, from: label(keys[0]), to: label(keys[11]) } };
}
