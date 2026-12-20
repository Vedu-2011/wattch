import { type MeterErrorCode, MAX_FILE_BYTES, parseMeterCsv } from "./parse";
import { type MeterProfile, buildProfile } from "./profile";

export type { MeterProfile } from "./profile";
export { realHeadlineShare, realTouShares, hasTimeOfDay } from "./price";
export { profileFromParam, profileToParam } from "./url";
export { MAX_FILE_BYTES } from "./parse";
export type { MeterErrorCode } from "./parse";

export type MeterFileResult =
  | { ok: true; profile: MeterProfile }
  | { ok: false; error: MeterErrorCode | "short" | "big"; have?: number };

/** File text → 12 months + time-of-day shares, or a plain reason it can't be used. */
export function readMeterFile(text: string): MeterFileResult {
  const parsed = parseMeterCsv(text);
  if (!parsed.ok) return parsed;
  const built = buildProfile(parsed.readings, parsed.hasTime);
  return built.ok ? built : { ok: false, error: built.error, ...("have" in built ? { have: built.have } : {}) };
}
