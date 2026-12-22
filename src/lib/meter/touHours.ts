import type { WindowId } from "./windows";

/**
 * When each time-of-use plan's periods happen, copied from the plan's own label (the EFL text in data/text/ or
 * data/text-dallas/). The reader (AI) only stored period names and shares; the hours are here, by plan id, each with
 * the exact words that say so. touHours.test.ts checks every quote is really in that plan's label text.
 *
 * A plan that is not listed here (or whose label does not state its hours) is "can't tell": we keep the label's split.
 * One entry per plan; `periods` lines up with that plan's pricing.touPeriods, in order:
 *   a WindowId        = the share of your use that falls in that window, in each month
 *   "rest"            = everything not in the other periods
 *   { w, months, overlay } = an extra credit on the use in a window, only in those months (it sits on top of the others)
 */
export type PeriodRule = WindowId | "rest" | { w: WindowId; months: readonly number[]; overlay: true };

export type PlanHours = {
  periods: readonly PeriodRule[];
  /** which period the page talks about ("your real night share"): index into touPeriods, and what to call it */
  headline: { index: number; en: string; es: string };
  /** exact words from the label that state the hours (whitespace-insensitive) */
  quotes: readonly string[];
};

const DAY_HOURS: PlanHours = {
  periods: ["day9-16", "rest"],
  headline: { index: 0, en: "use between 9 AM and 4 PM", es: "consumo entre 9 AM y 4 PM" },
  quotes: ["Day Hours = 9:00 AM – 4:00 PM"],
};
const BRIGHT_NIGHTS: PlanHours = {
  periods: ["rest", "night23-6"],
  headline: { index: 1, en: "night use (11 PM–6 AM)", es: "consumo de noche (11 PM–6 AM)" },
  quotes: ["Bright Nights hours are 11:00 PM to 06:00 AM"],
};
const TXU_FREE_NIGHTS: PlanHours = {
  periods: ["night21-5", "rest", { w: "night21-5", months: [7, 8, 9], overlay: true }],
  headline: { index: 0, en: "night use (9 PM–5 AM)", es: "consumo de noche (9 PM–5 AM)" },
  quotes: ["From 9:00 p.m. through 4:59 a.m. each day", "during July, August, and September"],
};

/** Plan id (Power to Choose's) → hours. Houston and Dallas ids never overlap. */
export const PLAN_HOURS: Readonly<Record<string, PlanHours>> = {
  // Amigo / Tara / Just Energy "Days" plans: the 9 AM–4 PM energy is credited back.
  // (Dec 22 2026: Dallas 24636 left this list — its label no longer adds up, so it is never ranked; Dallas 17263 joined.)
  "17330": DAY_HOURS, "17267": DAY_HOURS, "24638": DAY_HOURS, "17263": DAY_HOURS,
  // Chariot Bright Nights: free 11 PM–6 AM
  "34725": BRIGHT_NIGHTS, "34735": BRIGHT_NIGHTS, "34749": BRIGHT_NIGHTS, "35752": BRIGHT_NIGHTS, "34727": BRIGHT_NIGHTS, "35755": BRIGHT_NIGHTS,
  // Champion Free Weekends: all day Saturday and Sunday
  "10615": {
    periods: ["rest", "weekend"],
    headline: { index: 1, en: "weekend use", es: "consumo de fin de semana" },
    quotes: ["Weekend hours are all day Saturday and Sunday"],
  },
  // TXU Free Nights & Cool Summer (Houston). Its Dallas twin (36601) did not add up on its label check, so it is never ranked.
  // Dec 22 2026: Power to Choose now lists id 36599 as "Simple Value 12" (no time-of-use periods), so this returns "can't
  // tell" until the id is a time-of-use plan again. The Nov 16 label is kept in data/archive/2026-11-16/ for the tests.
  "36599": TXU_FREE_NIGHTS,
};
