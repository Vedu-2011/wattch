/**
 * Plain-prompt baseline, the run and the report. Prompt, answer reader and scoring live in src/lib/study/plainBaseline.ts.
 *
 *   ANTHROPIC_API_KEY=... npx tsx scripts/plain-baseline.ts run --prompt-commit <sha> [--workers 6] [--cap 2] [--out <folder>]
 *   npx tsx scripts/plain-baseline.ts report      (no API: rebuilds data/study/plain/summary.json + docs/PLAIN-BASELINE.md)
 *
 * One call per verified plan with saved label text. Each raw reply is appended to data/study/plain/replies.jsonl as it arrives,
 * so a stopped run picks up where it left off and never asks about the same plan twice. Never touches the live data files.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import type { PlanRecord } from "../src/lib/plans/schema";
import { askPlain, monthsFor, PRICE, references, REQUEST, type PlainReply } from "../src/lib/study/plainBaseline";

const args = process.argv.slice(2);
const opt = (flag: string, d: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : d);
export const DIR = opt("--out", "data/study/plain");
export const REPLIES = `${DIR}/replies.jsonl`;
const SESSIONS = `${DIR}/sessions.json`;
const FROZEN = "src/lib/study/plainBaseline.ts";

export type ReplyRow = PlainReply & {
  area: Area; id: string; provider: string; planName: string; model: string;
  startedAt: string; finishedAt: string;
  /** this Mac's 1-minute load average when the reply arrived */
  load: number;
};
type Session = { promptCommit: string; startedAt: string; endedAt: string; workers: number; calls: number; dollars: number; failed: string[]; withoutText: string[] };

export const loadPlans = (area: Area) => (JSON.parse(readFileSync(AREAS[area].dataFile, "utf8")) as { plans: PlanRecord[] }).plans;
export const readReplies = (): ReplyRow[] =>
  existsSync(REPLIES) ? readFileSync(REPLIES, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as ReplyRow) : [];

async function run() {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const promptCommit = opt("--prompt-commit", "");
  if (!promptCommit) throw new Error("--prompt-commit <sha> is needed: the prompt has to be committed first");
  // throws when the prompt + scoring file differs from the committed one
  execFileSync("git", ["diff", "--quiet", promptCommit, "--", FROZEN]);
  const workers = Number(opt("--workers", "6")), cap = Number(opt("--cap", "2"));
  mkdirSync(DIR, { recursive: true });

  const old = readReplies();
  const done = new Set(old.map((r) => `${r.area}/${r.id}`));
  let spent = old.reduce((s, r) => s + r.dollars, 0);
  const session: Session = { promptCommit, startedAt: new Date().toISOString(), endedAt: "", workers, calls: 0, dollars: 0, failed: [], withoutText: [] };
  const queue: { area: Area; id: string; provider: string; planName: string; text: string }[] = [];
  for (const area of ["houston", "dallas"] as Area[]) {
    for (const r of references(loadPlans(area), area)) {
      const path = `${AREAS[area].textDir}/${r.id}.txt`;
      const text = existsSync(path) ? readFileSync(path, "utf8") : "";
      if (!text.trim()) session.withoutText.push(`${area}/${r.id}`);
      else if (!done.has(`${area}/${r.id}`)) queue.push({ area, id: r.id, provider: r.provider, planName: r.planName, text });
    }
  }
  const total = queue.length;
  let stopped = "";
  async function worker() {
    for (let p = queue.shift(); p; p = queue.shift()) {
      // leave room for every call that may be in the air at the same time (16,000 output tokens is under 1 cent)
      if (spent > cap - workers * 0.01) { stopped = `CAP: $${spent.toFixed(4)} spent of $${cap}`; return; }
      const startedAt = new Date().toISOString();
      try {
        const reply = await askPlain(key!, p.text, monthsFor(p.area));
        const row: ReplyRow = { area: p.area, id: p.id, provider: p.provider, planName: p.planName, model: REQUEST.model, startedAt, finishedAt: new Date().toISOString(), load: Number(loadavg()[0].toFixed(2)), ...reply };
        appendFileSync(REPLIES, JSON.stringify(row) + "\n");
        spent += reply.dollars; session.calls++; session.dollars += reply.dollars;
        console.log(`${session.calls}/${total} ${p.area} ${p.id} ${reply.ms} ms ${reply.outputTokens} out  $${spent.toFixed(4)}`);
      } catch (e) {
        const message = e instanceof Error ? e.message : "unknown";
        session.failed.push(`${p.area}/${p.id}: ${message.slice(0, 160)}`);
        console.log(`NO REPLY ${p.area}/${p.id}: ${message.slice(0, 160)}`);
        // a wrong key, no credit or a bad request won't fix itself: stop the whole run
        if (/Claude API 4(?!29)/.test(message)) { stopped = message.slice(0, 160); queue.length = 0; return; }
      }
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  session.endedAt = new Date().toISOString();
  session.dollars = Number(session.dollars.toFixed(6));
  const sessions: Session[] = existsSync(SESSIONS) ? JSON.parse(readFileSync(SESSIONS, "utf8")) : [];
  writeFileSync(SESSIONS, JSON.stringify([...sessions, session], null, 1) + "\n");
  console.log(`${stopped || "DONE"} · ${session.calls} replies this session · ${session.failed.length} failed · $${spent.toFixed(4)} in total at $${PRICE.inputPerM}/$${PRICE.outputPerM} per M`);
}

async function main() {
  if (args[0] === "run") return run();
  throw new Error("use: run");
}

if (process.argv[1]?.endsWith("plain-baseline.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
