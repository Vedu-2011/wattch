/**
 * Miss table: every label the AI reader alone did not verify in at least 2 of the 3 saved study runs, grouped by cause.
 * No AI calls. Reads data/study/runs/*.json (what the study saw) and data/plans*.json (what the live app does now).
 * Descriptive only: nothing here changes the reader or the study's score.
 * Usage: npx tsx scripts/miss-table.ts   → data/study/plain/misses.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import type { PlanRecord } from "../src/lib/plans/schema";
import type { StudyRow } from "./study";

export const CAUSES = {
  noText: "No label text saved: nothing readable at the label link",
  pricesNotInText: "The prices the AI gave are not in the label's text",
  noDelivery: "The label does not print the delivery charge",
  other: "Other price mismatch, cause not known from the saved rows",
} as const;
export type Cause = keyof typeof CAUSES;

const NO_TEXT = "No label text saved";
const NOT_READABLE = "The label's prices aren't readable";
const MISMATCH = "Our math didn't match the label";

function causeOf(misses: StudyRow[], live: PlanRecord): Cause {
  const count = (start: string) => misses.filter((r) => r.message.startsWith(start)).length;
  if (count(NO_TEXT) >= 2) return "noText";
  if (count(NOT_READABLE) >= 2) return "pricesNotInText";
  if (count(MISMATCH) < 2) throw new Error(`${live.meta.id}: no cause fits (${misses.map((r) => r.message).join(" | ")})`);
  // set by the live build only when adding the utility's delivery charge made all 3 printed prices match
  return live.check.tduFilled ? "noDelivery" : "other";
}

/** What the live app does with the label now, read off its record. */
function liveNow(p: PlanRecord): string {
  if (p.check.status !== "verified") return p.check.status === "unread" ? "not verified: no label text to read" : "not verified: the math still doesn't match";
  if (p.read.parsedBy.startsWith("code")) return `verified: ${p.read.parsedBy.replace(/^code \((.*)\)$/, "code reads it ($1)")}`;
  if (p.read.parsedBy.includes("code fix")) return "verified: AI read plus a code fix";
  if (p.check.tduFilled) return "verified: code adds the utility's delivery charge";
  return "verified: the live build's own AI read passed";
}

export function missTable() {
  const rows: { area: Area; id: string; provider: string; planName: string; cause: Cause; live: string; verified: boolean }[] = [];
  let labels = 0, dataRead = "";
  for (const area of ["houston", "dallas"] as Area[]) {
    const { plans, builtAt } = JSON.parse(readFileSync(AREAS[area].dataFile, "utf8")) as { plans: PlanRecord[]; builtAt: string };
    if (dataRead && dataRead !== builtAt.slice(0, 10)) throw new Error("the two cities were read on different days");
    dataRead = builtAt.slice(0, 10);
    const runs = [1, 2, 3].map((n) => new Map((JSON.parse(readFileSync(`data/study/runs/${area}-run${n}.json`, "utf8")) as { rows: StudyRow[] }).rows.map((r) => [r.id, r])));
    for (const p of plans) {
      labels++;
      const seen = runs.map((m) => m.get(p.meta.id)!);
      if (seen.some((r) => !r)) throw new Error(`${area}/${p.meta.id} is not in all 3 runs`);
      const misses = seen.filter((r) => r.verdict !== "verified");
      if (misses.length < 2) continue;
      rows.push({ area, id: p.meta.id, provider: p.meta.provider, planName: p.meta.planName, cause: causeOf(misses, p), live: liveNow(p), verified: p.check.status === "verified" });
    }
  }
  const groups = (Object.keys(CAUSES) as Cause[]).map((cause) => {
    const mine = rows.filter((r) => r.cause === cause);
    const live: Record<string, number> = {};
    for (const r of mine) live[r.live] = (live[r.live] ?? 0) + 1;
    // the example is the first label that ended the way most of its group did
    const usual = Object.entries(live).sort((a, b) => b[1] - a[1])[0]?.[0];
    const ex = mine.find((r) => r.live === usual);
    return { cause: CAUSES[cause], count: mine.length, example: ex && { area: ex.area, id: ex.id, provider: ex.provider, planName: ex.planName, live: ex.live }, verifiedLive: mine.filter((r) => r.verified).length, live };
  });
  const total = groups.reduce((s, g) => s + g.count, 0);
  if (total !== 87 || labels !== 342) throw new Error(`expected 87 misses of 342 labels, got ${total} of ${labels}`);
  return { labels, dataRead, misses: total, verifiedLive: rows.filter((r) => r.verified).length, groups, rows };
}

if (process.argv[1]?.endsWith("miss-table.ts")) {
  const t = missTable();
  mkdirSync("data/study/plain", { recursive: true });
  writeFileSync("data/study/plain/misses.json", JSON.stringify(t, null, 1) + "\n");
  console.log(JSON.stringify({ ...t, rows: t.rows.length }, null, 1));
}
