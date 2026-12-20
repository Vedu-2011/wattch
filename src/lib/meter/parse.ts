/**
 * Reads a usage file the visitor downloaded from their own Smart Meter Texas account (or any CSV shaped like it):
 * one row per reading, with a date (and, for interval files, a start time) and a kWh column.
 *
 * Smart Meter Texas's own user guide says the portal exports a CSV, but it does not print the file's column names
 * (docs/SOURCES.md), so nothing here assumes them. The columns are found by their header words instead:
 *   - kWh: the header must contain "kwh" (so we never guess a unit);
 *   - time: one column holding date + time, OR a date column plus a start-time column;
 *   - a date column with no time at all = daily readings (monthly totals only, no time-of-day split).
 * Pure code. Runs in the browser; nothing is uploaded.
 */
export type Reading = { y: number; mo: number; d: number; h: number; kwh: number };

export type MeterErrorCode =
  | "empty" | "tooBig" | "noKwh" | "noDate" | "endOnly" | "zone" | "negative" | "generation" | "badRows" | "noRows";

export type ParsedMeter = { readings: Reading[]; hasTime: boolean };
export type MeterParse = ({ ok: true } & ParsedMeter) | { ok: false; error: MeterErrorCode };

/** About 5 years of 15-minute readings is ~175,000 rows (~12 MB). Anything bigger is not a home's usage file. */
export const MAX_FILE_BYTES = 20_000_000;
/** Rows we could not read, as a share of all rows, before the whole file is refused. */
const BAD_ROW_LIMIT = 0.01;

/** Splits one CSV line: commas (or semicolons / tabs), double-quoted cells, "" for a quote inside one. */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { out.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const pickSeparator = (head: string) => {
  const counts = [",", ";", "\t"].map((s) => [s, head.split(s).length] as const);
  return counts.sort((a, b) => b[1] - a[1])[0][0];
};

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const DATE_RE = /(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})\/(\d{1,2})\/(\d{4})/;
const TIME_RE = /(\d{1,2}):(\d{2})(?::\d{2})?(?:\.\d+)?\s*([ap])?\.?m?\.?/i;
const ZONE_RE = /(?:\d|\s)(?:z|utc|gmt|[+-]\d{2}:?\d{2})\s*$/i;

function readDate(s: string): { y: number; mo: number; d: number } | null {
  const m = DATE_RE.exec(s);
  if (!m) return null;
  const [y, mo, d] = m[1] ? [+m[1], +m[2], +m[3]] : [+m[6], +m[4], +m[5]];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? { y, mo, d } : null;
}

/** Hour (0–23) of a time of day; understands 24-hour clocks and "2:15 PM". "24:00" is not a start time, so it is refused. */
function readHour(s: string): number | null {
  // the time must not be the tail of a date-only string
  const m = TIME_RE.exec(s.replace(DATE_RE, " "));
  if (!m) return null;
  let h = +m[1];
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[3].toLowerCase() === "p" ? 12 : 0);
  }
  return h >= 0 && h <= 23 ? h : null;
}

const kwhNumber = (s: string) => {
  const t = s.replace(/,/g, "").trim();
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
};

type Cols = { kwh: number; ts: number | null; date: number | null; time: number | null; gen: number[] };

function findColumns(header: string[]): Cols | MeterErrorCode {
  const h = header.map(norm);
  const kwh = h.findIndex((x) => /\bkwh\b|kilowatt/.test(x) || x.includes("kwh"));
  if (kwh < 0) return "noKwh";
  const idx = (re: RegExp) => h.map((x, i) => (re.test(x) ? i : -1)).filter((i) => i >= 0 && i !== kwh);
  const ts = idx(/timestamp|date ?time|datetime|date and time/)[0] ?? null;
  const dates = idx(/date/).filter((i) => i !== ts);
  const times = idx(/time|hour|start|begin/).filter((i) => i !== ts && !dates.includes(i));
  const starts = times.filter((i) => /start|begin/.test(h[i]));
  const plain = times.filter((i) => !/end|stop/.test(h[i]));
  const time = starts[0] ?? plain[0] ?? null;
  // a date column may also be named "usage date"; a start/end column of dates is not a date column we want twice
  const date = dates.find((i) => !/end|stop/.test(h[i])) ?? dates[0] ?? null;
  if (ts === null && date === null) return "noDate";
  const onlyEnd = ts === null && time === null && times.length > 0;
  if (onlyEnd) return "endOnly";
  const gen = h.map((x, i) => (/generation|reading type/.test(x) ? i : -1)).filter((i) => i >= 0 && i !== kwh);
  return { kwh, ts, date, time, gen };
}

export function parseMeterCsv(text: string): MeterParse {
  const body = text.replace(/^\uFEFF/, "");
  if (body.length > MAX_FILE_BYTES) return { ok: false, error: "tooBig" };
  const lines = body.split(/\r\n|\n|\r/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return { ok: false, error: "empty" };
  const sep = pickSeparator(lines[0]);
  const cols = findColumns(splitLine(lines[0], sep));
  if (typeof cols === "string") return { ok: false, error: cols };

  const readings: Reading[] = [];
  let bad = 0, timedRows = 0, seenRows = 0;
  for (let i = 1; i < lines.length; i++) {
    const cells = splitLine(lines[i], sep);
    seenRows++;
    const raw = cells[cols.kwh] ?? "";
    const kwh = raw === "" ? null : kwhNumber(raw);
    if (kwh === null) { bad++; continue; }
    if (kwh < 0) return { ok: false, error: "negative" };
    if (cols.gen.some((g) => /^(g|gen\w*)$/i.test((cells[g] ?? "").trim()))) return { ok: false, error: "generation" };
    const dateText = cells[(cols.ts ?? cols.date)!] ?? "";
    const timeText = cols.time !== null ? cells[cols.time] ?? "" : dateText;
    if (ZONE_RE.test(timeText) || ZONE_RE.test(dateText)) return { ok: false, error: "zone" };
    const date = readDate(dateText);
    const h = readHour(timeText);
    // a timestamp or time column that has no readable time on this row is a bad row; a plain date column just has no time
    if (!date || (h === null && (cols.ts !== null || cols.time !== null))) { bad++; continue; }
    if (h !== null) timedRows++;
    readings.push({ ...date, h: h ?? 0, kwh });
  }
  if (readings.length === 0) return { ok: false, error: "noRows" };
  if (bad / seenRows > BAD_ROW_LIMIT) return { ok: false, error: "badRows" };
  // some rows timed and some not is not a file we can trust for time of day
  if (timedRows !== 0 && timedRows !== readings.length) return { ok: false, error: "badRows" };
  return { ok: true, readings, hasTime: timedRows > 0 };
}
