/**
 * The few time-of-day windows the time-of-use plans in our data are priced on (each one read from a plan's own label,
 * see touHours.ts). A window is a set of hours, every day or weekends only. Hours are wall-clock hours (0–23) in
 * Texas time as they appear in the meter file; an interval counts in the hour it starts in.
 */
export type WindowId = "day9-16" | "night23-6" | "night21-5" | "weekend";

export type Window = {
  id: WindowId;
  days: "all" | "weekend";
  /** first hour in the window */
  start: number;
  /** first hour after the window; smaller than start means it wraps past midnight (23 → 6) */
  end: number;
};

/** The ORDER matters: the page link (?t=) writes the windows in this order. Only ever append. */
export const WINDOWS: readonly Window[] = [
  { id: "day9-16", days: "all", start: 9, end: 16 },
  { id: "night23-6", days: "all", start: 23, end: 6 },
  { id: "night21-5", days: "all", start: 21, end: 5 },
  { id: "weekend", days: "weekend", start: 0, end: 24 },
];

export const WINDOW_IDS = WINDOWS.map((w) => w.id);

/** dayOfWeek: 0 = Sunday … 6 = Saturday. */
export function inWindow(w: Window, dayOfWeek: number, hour: number): boolean {
  if (w.days === "weekend" && dayOfWeek !== 0 && dayOfWeek !== 6) return false;
  return w.start <= w.end ? hour >= w.start && hour < w.end : hour >= w.start || hour < w.end;
}

/** Day of week for a calendar date, without any time zone (so the same answer on every computer). */
export const dayOfWeek = (y: number, month1: number, d: number) => new Date(Date.UTC(y, month1 - 1, d)).getUTCDay();

export const daysInMonth = (y: number, month1: number) => new Date(Date.UTC(y, month1, 0)).getUTCDate();
