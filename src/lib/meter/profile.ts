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

type DayCount = { slots: Set<number>; rows: number };
type MonthBucket = { y: number; mo: number; kwh: number; days: Map<number, DayCount>; inWin: number[] };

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
    const day = b.days.get(r.d) ?? { slots: new Set<number>(), rows: 0 };
    day.slots.add(r.h * 60 + (r.mi ?? 0));
    day.rows++;
    b.days.set(r.d, day);
    if (hasTime) {
      const dow = dayOfWeek(r.y, r.mo, r.d);
      WINDOWS.forEach((w, i) => { if (inWindow(w, dow, r.h)) b!.inWin[i] += r.kwh; });
    }
  }
  // readings per hour in this file (4 for 15-minute data, 1 for hourly): the most distinct start minutes any one hour has
  const perHour = new Map<number, Set<number>>();
  if (hasTime) for (const r of readings) {
    const k = ym(r.y, r.mo) * 100000 + r.d * 100 + r.h;
    (perHour.get(k) ?? perHour.set(k, new Set()).get(k)!).add(r.mi ?? 0);
  }
  const slotsPerHour = Math.max(1, ...[...perHour.values()].map((v) => v.size));
  // a day is complete when it has about every slot of the file's cadence (a clock change skips or repeats one hour) and no duplicates
  const dayOk = (d: DayCount) => d.slots.size >= MIN_HOURS_PER_DAY * slotsPerHour && d.rows - d.slots.size <= slotsPerHour;
  const complete = [...buckets.entries()]
    .filter(([, b]) => b.days.size === daysInMonth(b.y, b.mo) && (!hasTime || [...b.days.values()].every(dayOk)))
    .map(([k]) => k)
    .sort((a, b) => a - b);
  const set = new Set(complete);
  // the newest 12 months in a row, wherever they sit in the file
  const last = [...complete].reverse().find((e) => Array.from({ length: 12 }, (_, i) => e - i).every((k) => set.has(k)));
  if (last === undefined) {
    // longest full run anywhere, so the message is honest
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
