import { describe, expect, it } from "vitest";
import { readMeterFile } from ".";
import { parseMeterCsv } from "./parse";
import { buildProfile } from "./profile";
import { dayHeavyHome, nightHeavyHome, syntheticCsv } from "./synthetic";

const YEAR = { from: { y: 2025, mo: 12 }, months: 12 };

describe("reading a meter file (all synthetic files, made-up numbers)", () => {
  it("12 hourly months → 12 monthly totals in Jan→Dec order + time-of-day shares", () => {
    const r = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: () => 1 }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // flat 1 kWh/hour: month total = 24 × days; Dec 2025 is the first month of the run but lands in slot 11
    expect(r.profile.months).toEqual([744, 672, 744, 720, 744, 720, 744, 744, 720, 744, 720, 744]);
    expect(r.profile.from).toBe("2025-12");
    expect(r.profile.to).toBe("2026-11");
    // 7 of 24 hours are 11 PM–6 AM, 7 are 9 AM–4 PM, 8 are 9 PM–5 AM
    expect(r.profile.shares!["night23-6"][0]).toBeCloseTo(7 / 24, 3);
    expect(r.profile.shares!["day9-16"][5]).toBeCloseTo(7 / 24, 3);
    expect(r.profile.shares!["night21-5"][3]).toBeCloseTo(8 / 24, 3);
  });

  it("weekend share counts only Saturdays and Sundays", () => {
    const r = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: () => 1 }));
    if (!r.ok) throw new Error("should read");
    // January 2026: Saturdays 3,10,17,24,31 and Sundays 4,11,18,25 = 9 weekend days of 31
    expect(r.profile.shares!.weekend[0]).toBeCloseTo(9 / 31, 3);
  });

  it("15-minute rows and one-column timestamps give the same answer as hourly rows", () => {
    const hourly = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: dayHeavyHome }));
    const quarter = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: dayHeavyHome, shape: "15min" }));
    const stamp = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: dayHeavyHome, shape: "stamp" }));
    expect(hourly.ok && quarter.ok && stamp.ok).toBe(true);
    if (!hourly.ok || !quarter.ok || !stamp.ok) return;
    expect(quarter.profile.shares!["night23-6"]).toEqual(hourly.profile.shares!["night23-6"]);
    expect(stamp.profile.months).toEqual(hourly.profile.months);
  });

  it("daily readings give real monthly totals but no time-of-day split", () => {
    const r = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: () => 1, shape: "daily" }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.months[0]).toBe(744);
    expect(r.profile.shares).toBeNull();
  });

  it("uses the newest 12 months when the file holds 24", () => {
    const r = readMeterFile(syntheticCsv({ from: { y: 2024, mo: 12 }, months: 24, kwhAt: (_d, _h, mo) => (mo === 1 ? 2 : 1) }));
    if (!r.ok) throw new Error("should read");
    expect(r.profile.from).toBe("2025-12");
    expect(r.profile.months[0]).toBe(1488); // January: 2 kWh × 24 × 31
  });

  it("refuses a file with fewer than 12 full months, and says how many it found", () => {
    const r = readMeterFile(syntheticCsv({ from: { y: 2026, mo: 1 }, months: 8, kwhAt: () => 1 }));
    expect(r).toEqual({ ok: false, error: "short", have: 8 });
  });

  it("a missing day makes that month incomplete — nothing is filled in", () => {
    const r = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: () => 1, skipDays: ["2026-3-14"] }));
    expect(r.ok).toBe(false);
  });

  it("a day with too few hours makes the month incomplete", () => {
    const csv = syntheticCsv({ ...YEAR, kwhAt: () => 1 }).split("\n").filter((l) => !/^03\/14\/2026,(0[0-9]|1[0-4]):00/.test(l)).join("\n");
    expect(readMeterFile(csv).ok).toBe(false);
  });

  it("a month under 50 kWh is raised to the app's 50 kWh floor (same rule as typed months)", () => {
    const r = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: () => 0.01 }));
    if (!r.ok) throw new Error("should read");
    expect(r.profile.months.every((m) => m === 50)).toBe(true);
  });

  it("a month over 10,000 kWh is refused as a likely typo or business meter", () => {
    expect(readMeterFile(syntheticCsv({ ...YEAR, kwhAt: () => 20 }))).toEqual({ ok: false, error: "big" });
  });
});

describe("what a file may look like", () => {
  const ok = (rows: string) => parseMeterCsv(rows);
  it("understands 12-hour clocks, quotes, thousands commas and a BOM", () => {
    const r = ok('\uFEFFDate,"Start Time","Usage, kWh"\n01/02/2026,"1:15 PM","1,234.5"\n01/02/2026,12:00 AM,0.5\n');
    expect(r.ok && r.readings).toEqual([{ y: 2026, mo: 1, d: 2, h: 13, mi: 15, kwh: 1234.5 }, { y: 2026, mo: 1, d: 2, h: 0, mi: 0, kwh: 0.5 }]);
  });
  it("takes the START time when a file has start and end columns", () => {
    const r = ok("Usage Date,Start Time,End Time,Usage kWh\n2026-01-02,09:00,09:15,0.2\n");
    expect(r.ok && r.readings[0].h).toBe(9);
  });
  it("refuses a file with only an end time (the hour could be wrong)", () => {
    expect(ok("Date,End Time,kWh\n2026-01-02,09:15,0.2\n")).toEqual({ ok: false, error: "endOnly" });
  });
  it("refuses a kWh column that does not say kWh (never guesses a unit)", () => {
    expect(ok("Date,Usage\n2026-01-02,3\n")).toEqual({ ok: false, error: "noKwh" });
  });
  it("refuses a file with no date column", () => {
    expect(ok("Hour,kWh\n3,1\n")).toEqual({ ok: false, error: "noDate" });
  });
  it("refuses times that carry a time zone (we need Texas clock time)", () => {
    expect(ok("Timestamp,kWh\n2026-01-02T09:00:00Z,0.2\n")).toEqual({ ok: false, error: "zone" });
    expect(ok("Timestamp,kWh\n2026-01-02T09:00:00-06:00,0.2\n")).toEqual({ ok: false, error: "zone" });
  });
  it("refuses solar generation rows and negative usage", () => {
    expect(ok("Date,Start Time,kWh,Consumption Generation\n01/02/2026,09:00,1,Generation\n")).toEqual({ ok: false, error: "generation" });
    expect(ok("Date,Start Time,kWh\n01/02/2026,09:00,-1\n")).toEqual({ ok: false, error: "negative" });
  });
  it("refuses a file where more than 1% of rows can't be read, but skips a stray blank", () => {
    const good = Array.from({ length: 200 }, (_, i) => `01/02/2026,${String(i % 24).padStart(2, "0")}:00,1`);
    expect(ok(["Date,Start Time,kWh", ...good, "01/02/2026,05:00,"].join("\n")).ok).toBe(true);
    expect(ok(["Date,Start Time,kWh", ...good.slice(0, 20), "oops,x,y", "oops,x,y"].join("\n"))).toEqual({ ok: false, error: "badRows" });
  });
  it("empty and header-only files fail cleanly", () => {
    expect(ok("")).toEqual({ ok: false, error: "empty" });
    expect(ok("Date,kWh\n")).toEqual({ ok: false, error: "empty" });
  });
  it("buildProfile on nothing complete says 0", () => {
    expect(buildProfile([{ y: 2026, mo: 1, d: 1, h: 0, kwh: 1 }], true)).toEqual({ ok: false, error: "short", have: 0 });
  });
});

describe("night shares of the two synthetic homes", () => {
  it("the day-heavy home uses about 12% of its kWh 11 PM–6 AM; the night-heavy home about 60%", () => {
    const day = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: dayHeavyHome }));
    const night = readMeterFile(syntheticCsv({ ...YEAR, kwhAt: nightHeavyHome }));
    if (!day.ok || !night.ok) throw new Error("should read");
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / 12;
    expect(avg(day.profile.shares!["night23-6"])).toBeLessThan(0.15);
    expect(avg(night.profile.shares!["night23-6"])).toBeGreaterThan(0.55);
  });
});

describe("review fixes (synthetic files)", () => {
  it("refuses a 15-minute year where 3 of 4 readings per hour are missing after day 1", () => {
    const full = syntheticCsv({ ...YEAR, kwhAt: () => 1, shape: "15min" }).trim().split("\n");
    const thin = [full[0], ...full.slice(1).filter((l, i) => i < 96 || l.includes(":00,"))].join("\n");
    const r = readMeterFile(thin);
    expect(r.ok).toBe(false);
  });
  it("finds the newest 12-month run even when a gap sits later in the file", () => {
    const csv = syntheticCsv({ from: { y: 2024, mo: 6 }, months: 20, kwhAt: () => 1, skipDays: ["2025-8-10"] });
    // Jun 2024 → Jan 2026; Aug 2025 has a gap, so the newest 12 in a row end in Jul 2025 (Aug 2024 → Jul 2025)
    const early = readMeterFile(csv);
    expect(early.ok && early.profile.to).toBe("2025-07");
    const csv2 = syntheticCsv({ from: { y: 2024, mo: 1 }, months: 26, kwhAt: () => 1, skipDays: ["2026-1-5"] });
    const r = readMeterFile(csv2);
    expect(r.ok && r.profile.to).toBe("2025-12");
  });
  it("rejects kilowatts (power), generation columns and end-only timestamps", () => {
    expect(parseMeterCsv("Date,Start Time,Power (kilowatts)\n01/02/2026,01:00,1\n")).toEqual({ ok: false, error: "noKwh" });
    expect(parseMeterCsv("Date,Start Time,Generation kWh\n01/02/2026,01:00,1\n")).toEqual({ ok: false, error: "generation" });
    expect(parseMeterCsv("End Timestamp,kWh\n2026-01-02 06:00,1\n")).toEqual({ ok: false, error: "endOnly" });
  });
  it("refuses decimal commas and impossible dates/times instead of guessing", () => {
    expect(parseMeterCsv("Date;kWh\n2026-01-02;20,5\n")).toEqual({ ok: false, error: "noRows" });
    expect(parseMeterCsv("Date,kWh\n2026-02-31,5\n")).toEqual({ ok: false, error: "noRows" });
    expect(parseMeterCsv("Date,Start Time,kWh\n01/02/2026,08:90,5\n")).toEqual({ ok: false, error: "noRows" });
  });
});
