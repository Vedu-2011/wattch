import { dayOfWeek, daysInMonth } from "./windows";

/**
 * SYNTHETIC meter files for tests and demos. Made-up numbers, not any real home. Never imported by the app itself.
 * kwhAt(dayOfWeek, hour, month1) = kWh used in that hour.
 */
export type SyntheticOpts = {
  /** first month, e.g. { y: 2025, mo: 12 } */
  from: { y: number; mo: number };
  months: number;
  kwhAt: (dow: number, hour: number, mo: number) => number;
  /** "hourly" (Date,Start Time,kWh) or "15min" (4 rows an hour) or "daily" (Date,kWh) or "stamp" (one Timestamp column) */
  shape?: "hourly" | "15min" | "daily" | "stamp";
  /** skip these "y-mo-d" days entirely (to test gaps) */
  skipDays?: string[];
};

const p2 = (n: number) => String(n).padStart(2, "0");

export function syntheticCsv(o: SyntheticOpts): string {
  const shape = o.shape ?? "hourly";
  const rows: string[] = [shape === "daily" ? "Date,kWh" : shape === "stamp" ? "Timestamp,Usage kWh" : "Date,Start Time,kWh"];
  for (let i = 0; i < o.months; i++) {
    const idx = o.from.y * 12 + (o.from.mo - 1) + i;
    const y = Math.floor(idx / 12), mo = (idx % 12) + 1;
    for (let d = 1; d <= daysInMonth(y, mo); d++) {
      if (o.skipDays?.includes(`${y}-${mo}-${d}`)) continue;
      const dow = dayOfWeek(y, mo, d);
      const date = `${p2(mo)}/${p2(d)}/${y}`;
      if (shape === "daily") {
        let sum = 0;
        for (let h = 0; h < 24; h++) sum += o.kwhAt(dow, h, mo);
        rows.push(`${date},${sum.toFixed(3)}`);
        continue;
      }
      for (let h = 0; h < 24; h++) {
        const k = o.kwhAt(dow, h, mo);
        if (shape === "15min") for (let q = 0; q < 4; q++) rows.push(`${date},${p2(h)}:${p2(q * 15)},${(k / 4).toFixed(4)}`);
        else if (shape === "stamp") rows.push(`${y}-${p2(mo)}-${p2(d)} ${p2(h)}:00,${k.toFixed(3)}`);
        else rows.push(`${date},${p2(h)}:00,${k.toFixed(3)}`);
      }
    }
  }
  return rows.join("\n") + "\n";
}

/** A home that is out all day and uses little at night: ~12% of its kWh falls 11 PM–6 AM (Chariot's label assumes 35%). */
export const dayHeavyHome = (dow: number, hour: number, mo: number): number => {
  const summer = mo >= 6 && mo <= 9 ? 1.6 : 1;
  const base = hour >= 23 || hour < 6 ? 0.25 : hour >= 17 && hour < 22 ? 1.4 : 0.8;
  return base * summer * (dow === 0 || dow === 6 ? 1.1 : 1);
};

/** A home that runs the dishwasher, dryer and EV at night: well over the label's 35% falls 11 PM–6 AM. */
export const nightHeavyHome = (_dow: number, hour: number, mo: number): number => {
  const summer = mo >= 6 && mo <= 9 ? 1.4 : 1;
  return (hour >= 23 || hour < 6 ? 1.8 : 0.5) * summer;
};
