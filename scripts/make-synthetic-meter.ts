// Writes SYNTHETIC meter files (made-up homes, not real people) to test-data/meter/ for browser testing.
// Run: npx tsx scripts/make-synthetic-meter.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { dayHeavyHome, nightHeavyHome, syntheticCsv } from "../src/lib/meter/synthetic";

const from = { y: 2025, mo: 12 }, months = 12;
mkdirSync("test-data/meter", { recursive: true });
const out = (name: string, csv: string) => { writeFileSync(`test-data/meter/${name}`, csv); console.log(name, csv.length, "bytes"); };
out("SYNTHETIC-day-heavy-hourly.csv", syntheticCsv({ from, months, kwhAt: dayHeavyHome }));
out("SYNTHETIC-night-heavy-15min.csv", syntheticCsv({ from, months, kwhAt: nightHeavyHome, shape: "15min" }));
out("SYNTHETIC-daily-only.csv", syntheticCsv({ from, months, kwhAt: dayHeavyHome, shape: "daily" }));
out("SYNTHETIC-too-short.csv", syntheticCsv({ from, months: 5, kwhAt: dayHeavyHome }));
