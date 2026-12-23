/**
 * Accuracy study, step 1: re-read every saved Houston + Dallas label N times with the app's own reader
 * (same model, same prompt, same one-retry loop: parseEfl). Fresh API calls each time, no prompt caching.
 * Reads the label text saved on the Dec 22 data build (data/text, data/text-dallas). Never touches the live data files.
 *
 * Usage: ANTHROPIC_API_KEY=... npx tsx scripts/study.ts [--runs 3] [--workers 6] [--cap 15]
 * Resumable: results go to data/study/runs/<area>-run<N>.json after every label; done labels are skipped.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { labelCheck } from "../src/lib/bill";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import { PlanPricing, type PlanRecord } from "../src/lib/plans/schema";
import { grounded, parseEfl, READER_MODEL } from "../src/lib/reader/parse";

const args = process.argv.slice(2);
const num = (flag: string, d: number) => (args.includes(flag) ? Number(args[args.indexOf(flag) + 1]) : d);
const RUNS = num("--runs", 3);
const WORKERS = num("--workers", 6);
const CAP_DOLLARS = num("--cap", 15);
const MAX_TRIES = 4;
/** Haiku 5.5 list price per million tokens (Anthropic pricing table, Nov 2026). */
export const PRICE = { inputPerM: 0.1, outputPerM: 0.5 };
const OUT_DIR = args.includes("--out") ? args[args.indexOf("--out") + 1] : "data/study/runs";
const LIMIT = num("--limit", Infinity);

export type CallLog = { inputTokens: number; outputTokens: number; dollars: number; firstVerdict?: Verdict };
export type Verdict = "verified" | "mismatch" | "unreadable";
export type StudyRow = {
  id: string;
  provider: string;
  planName: string;
  verdict: Verdict;
  /** reader calls for this label (1 = first read, 2 = first read + the one retry) */
  attempts: number;
  /** verdict of the first call alone, before the retry */
  firstVerdict: Verdict;
  message: string;
  pricing: PlanPricing | null;
  calls: { inputTokens: number; outputTokens: number; dollars: number }[];
  at: string;
};

const ctx = new AsyncLocalStorage<{ calls: CallLog[]; text: string }>();
let spent = 0, callsMade = 0;

/** Every reader call goes through fetch: record usage + judge the first answer, without changing the app's code. */
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const res = await realFetch(input, init);
  const store = ctx.getStore();
  if (!store || !String(input).includes("api.anthropic.com") || !res.ok) return res;
  const data = (await res.clone().json()) as { content: { type: string; input?: unknown }[]; usage: { input_tokens: number; output_tokens: number } };
  const dollars = (data.usage.input_tokens * PRICE.inputPerM + data.usage.output_tokens * PRICE.outputPerM) / 1e6;
  spent += dollars; callsMade++;
  const entry: CallLog = { inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens, dollars };
  if (store.calls.length === 0) entry.firstVerdict = judge(store.text, data.content.find((c) => c.type === "tool_use")?.input);
  store.calls.push(entry);
  return res;
}) as typeof fetch;

/** Same rules parseEfl applies to one answer: fits the format → printed prices found in the text → code rebuilds them. */
export function judge(text: string, input: unknown): Verdict {
  const p = PlanPricing.safeParse(input);
  if (!p.success || !grounded(text, p.data)) return "unreadable";
  return labelCheck(p.data).ok ? "verified" : "mismatch";
}

async function readOne(text: string) {
  for (let tryNo = 1; ; tryNo++) {
    const store = { calls: [] as CallLog[], text };
    try {
      const r = await ctx.run(store, () => parseEfl(process.env.ANTHROPIC_API_KEY ?? "", text));
      return { r, calls: store.calls };
    } catch (e) {
      // count what the failed try cost, then back off (429 / 529 / timeouts)
      if (tryNo >= MAX_TRIES) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * 2 ** tryNo));
    }
  }
}

async function runArea(area: Area, run: number) {
  const { dataFile, textDir } = AREAS[area];
  const plans = (JSON.parse(await readFile(dataFile, "utf8")) as { plans: PlanRecord[] }).plans;
  const file = `${OUT_DIR}/${area}-run${run}.json`;
  const rows: StudyRow[] = existsSync(file) ? JSON.parse(await readFile(file, "utf8")).rows : [];
  const done = new Set(rows.map((r) => r.id));
  const queue = plans.slice(0, LIMIT).filter((p) => !done.has(p.meta.id));
  let saving = Promise.resolve();
  const save = () => (saving = saving.then(() => writeFile(file, JSON.stringify({ area, run, model: READER_MODEL, rows }, null, 1))));
  async function worker() {
    for (let p = queue.shift(); p; p = queue.shift()) {
      if (spent > CAP_DOLLARS) throw new Error(`CAP: spent $${spent.toFixed(3)} > $${CAP_DOLLARS}`);
      const path = `${textDir}/${p.meta.id}.txt`;
      const text = existsSync(path) ? await readFile(path, "utf8") : "";
      const base = { id: p.meta.id, provider: p.meta.provider, planName: p.meta.planName, at: new Date().toISOString() };
      let row: StudyRow;
      if (text.trim().length < 200) {
        row = { ...base, verdict: "unreadable", firstVerdict: "unreadable", attempts: 0, message: "No label text saved (the PDF had no readable text).", pricing: null, calls: [] };
      } else {
        try {
          const { r, calls } = await readOne(text);
          const verdict: Verdict = r.pricing ? (r.ok ? "verified" : "mismatch") : "unreadable";
          row = { ...base, verdict, attempts: r.attempts, firstVerdict: calls[0]?.firstVerdict ?? verdict, message: r.message, pricing: r.pricing,
            calls: calls.map(({ inputTokens, outputTokens, dollars }) => ({ inputTokens, outputTokens, dollars })) };
        } catch (e) {
          row = { ...base, verdict: "unreadable", firstVerdict: "unreadable", attempts: 0, message: `API error: ${e instanceof Error ? e.message.slice(0, 120) : "unknown"}`, pricing: null, calls: [] };
        }
      }
      rows.push(row);
      await save();
      console.log(`${area} run${run} ${String(rows.length).padStart(3)}/${plans.length} ${row.verdict.padEnd(10)} a${row.attempts}  calls ${callsMade}  $${spent.toFixed(4)}  ${p.meta.provider} — ${p.meta.planName}`);
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, worker));
  await saving;
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
  await mkdir(OUT_DIR, { recursive: true });
  for (let run = 1; run <= RUNS; run++) for (const area of ["houston", "dallas"] as Area[]) await runArea(area, run);
  const logFile = `${OUT_DIR}/../cost-log.json`;
  const log = existsSync(logFile) ? JSON.parse(await readFile(logFile, "utf8")) : [];
  log.push({ endedAt: new Date().toISOString(), outDir: OUT_DIR, calls: callsMade, dollars: Number(spent.toFixed(5)), price: PRICE });
  await writeFile(logFile, JSON.stringify(log, null, 1));
  console.log(`DONE · ${callsMade} calls this session · $${spent.toFixed(4)} at $${PRICE.inputPerM}/$${PRICE.outputPerM} per M`);
}

if (process.argv[1]?.endsWith("study.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
