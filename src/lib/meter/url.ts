import { WINDOWS } from "./windows";
import type { MeterProfile } from "./profile";

/**
 * The page link carries the meter result the same way it carries typed months (?m=): ?t= holds the share of each
 * month's kWh in each time-of-day window, in thousandths: 4 windows × 12 months, windows joined by "-", months by ".".
 * ?m= (the 12 monthly totals) rides along as always. The file itself never leaves the browser.
 */
export function profileToParam(profile: MeterProfile | null | undefined): string | null {
  if (!profile?.shares) return null;
  return WINDOWS.map((w) => profile.shares![w.id].map((s) => Math.round(s * 1000)).join(".")).join("-");
}

/** 48 shares of up to 4 digits and the marks between them are 239 letters. */
const PARAM_MAX = 240;

/** The profile in ?t=, given the 12 months from ?m=. Anything malformed is ignored (null), never guessed. */
export function profileFromParam(t: string | null | undefined, months: number[] | null): MeterProfile | null {
  if (!t || t.length > PARAM_MAX || !months || months.length !== 12) return null;
  const groups = t.split("-");
  if (groups.length !== WINDOWS.length) return null;
  const shares = {} as Record<string, number[]>;
  for (let i = 0; i < WINDOWS.length; i++) {
    const parts = groups[i].split(".");
    if (parts.length !== 12 || parts.some((x) => !/^\d{1,4}$/.test(x) || Number(x) > 1000)) return null;
    shares[WINDOWS[i].id] = parts.map((x) => Number(x) / 1000);
  }
  return { months, shares: shares as MeterProfile["shares"], };
}
