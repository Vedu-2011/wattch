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
import { HEADLINE_KWH } from "../src/lib/headline";
import { askPlain, cheapestPick, monthsFor, percentile, PRICE, PROMPT, readAnswer, references, REQUEST, score, type PlainReply, type Scored, type Share } from "../src/lib/study/plainBaseline";

const args = process.argv.slice(2);
const opt = (flag: string, d: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : d);
export const DIR = opt("--out", "data/study/plain");
export const REPLIES = `${DIR}/replies.jsonl`;
const SESSIONS = `${DIR}/sessions.json`;
/** misses sorted by hand after reading the replies; changes no score */
const NOTES = `${DIR}/miss-notes.json`;
/** nothing here may differ from the prompt commit when a call goes out: prompt, scoring, bill engine, live data, label text */
const FROZEN = ["src/lib", "data/plans.json", "data/plans-dallas.json", "data/text", "data/text-dallas"];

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
  // throws when any of it differs from the committed version
  execFileSync("git", ["diff", "--quiet", promptCommit, "--", ...FROZEN]);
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
  // saved after every reply, so a killed run still has its record
  const before: Session[] = existsSync(SESSIONS) ? JSON.parse(readFileSync(SESSIONS, "utf8")) : [];
  const saveSession = () => {
    session.endedAt = new Date().toISOString();
    writeFileSync(SESSIONS, JSON.stringify([...before, { ...session, dollars: Number(session.dollars.toFixed(6)) }], null, 1) + "\n");
  };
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
        saveSession();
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
  saveSession();
  console.log(`${stopped || "DONE"} · ${session.calls} replies this session · ${session.failed.length} failed · $${spent.toFixed(4)} in total at $${PRICE.inputPerM}/$${PRICE.outputPerM} per M`);
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const shareText = (s: Share) => `${s.k} of ${s.n} (${pct(s.rate)}; ${pct(s.low)}–${pct(s.high)})`;
const usd = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const range = (v: number[]) => ({ min: Math.min(...v), median: percentile(v, 50)!, max: Math.max(...v) });

/** Everything the doc says, from the saved replies + the live records. */
function summarize() {
  const replies = readReplies();
  const byKey = new Map(replies.map((r) => [`${r.area}/${r.id}`, r]));
  if (byKey.size !== replies.length) throw new Error("a plan has two reply rows");
  const refs = (["houston", "dallas"] as Area[]).flatMap((area) => references(loadPlans(area), area));
  const missing = refs.filter((r) => !byKey.has(`${r.area}/${r.id}`));
  if (missing.length || replies.length !== refs.length) throw new Error(`${missing.length} plans have no reply, ${replies.length} replies for ${refs.length} plans`);
  const rows: Scored[] = refs.map((r) => ({ ...r, answer: readAnswer(byKey.get(`${r.area}/${r.id}`)!.text) }));
  const flat = rows.map((r) => ({ ...r, answer: r.flatRule }));
  const pick = (f: (rs: Scored[]) => Scored[]) => ({ plainPrompt: score(f(rows)), flatRule: score(f(flat)) });
  const groups = {
    all: pick((r) => r),
    houston: pick((rs) => rs.filter((r) => r.area === "houston")),
    dallas: pick((rs) => rs.filter((r) => r.area === "dallas")),
    deliveryNotAdded: pick((rs) => rs.filter((r) => !r.deliveryAdded)),
    deliveryAdded: pick((rs) => rs.filter((r) => r.deliveryAdded)),
    creditOrMinimumFee: pick((rs) => rs.filter((r) => r.cliff)),
    noCreditOrFee: pick((rs) => rs.filter((r) => !r.cliff)),
  };
  const cheapest = Object.fromEntries((["houston", "dallas"] as Area[]).map((area) => {
    const mine = rows.filter((r) => r.area === area);
    return [area, { plainPrompt: cheapestPick(mine, (r) => r.answer), lowestAdvertised: cheapestPick(mine, (r) => r.advertised.k1000), flatRule: cheapestPick(mine, (r) => r.flatRule) }];
  }));
  const ms = replies.map((r) => r.ms), dollars = replies.reduce((s, r) => s + r.dollars, 0);
  const stops: Record<string, number> = {};
  for (const r of replies) stops[String(r.stopReason)] = (stops[String(r.stopReason)] ?? 0) + 1;
  const study = (JSON.parse(readFileSync("data/study/runs/houston-run1.json", "utf8")) as { rows: { at: string }[] }).rows;
  const starts = study.map((r) => Date.parse(r.at));
  const sessions = JSON.parse(readFileSync(SESSIONS, "utf8")) as Session[];
  return {
    promptCommit: sessions[0].promptCommit, model: REQUEST.model, sessions,
    firstCall: replies.map((r) => r.startedAt).sort()[0], lastReply: replies.map((r) => r.finishedAt).sort().at(-1)!,
    verifiedWithoutText: [...new Set(sessions.flatMap((s) => s.withoutText))].length,
    stops, neededMoreTries: replies.filter((r) => r.tries > 1).length,
    groups, cheapest,
    autopayCreditPlans: refs.filter((r) => r.referenceNoAutopay !== r.reference).length,
    formField: score(rows.filter((r) => r.formField)),
    speed: { medianMs: percentile(ms, 50)!, p95Ms: percentile(ms, 95)!, load: range(replies.map((r) => r.load)), workers: [...new Set(sessions.map((s) => s.workers))] },
    cost: { dollars, perLabel: dollars / replies.length, medianOutputTokens: percentile(replies.map((r) => r.outputTokens), 50)! },
    savedStudy: { labels: study.length, seconds: (Math.max(...starts) - Math.min(...starts)) / 1000 },
    rows: rows.map(({ area, id, provider, planName, reference, answer, flatRule, ranked, deliveryAdded, formField, cliff, referenceNoAutopay }) => ({ area, id, provider, planName, reference, referenceNoAutopay, answer, flatRule, ranked, deliveryAdded, formField, cliff })),
  };
}

type Misses = { labels: number; misses: number; verifiedLive: number; dataRead: string; groups: { cause: string; count: number; example: { area: Area; provider: string; planName: string; live: string }; live: Record<string, number> }[] };

function report() {
  const s = summarize();
  writeFileSync(`${DIR}/summary.json`, JSON.stringify(s, null, 1) + "\n");
  const misses = JSON.parse(readFileSync(`${DIR}/misses.json`, "utf8")) as Misses;
  const all = s.groups.all;
  const notes = JSON.parse(readFileSync(NOTES, "utf8")) as { groups: { why: string; ids: string[] }[] };
  const missed = s.rows.filter((r) => r.answer === null || Math.abs(r.answer - r.reference) > 0.01 * r.reference).map((r) => `${r.area}/${r.id}`).sort();
  if (JSON.stringify(notes.groups.flatMap((g) => g.ids).sort()) !== JSON.stringify(missed)) throw new Error(`${NOTES} doesn't list exactly the ${missed.length} misses`);
  // the plain prompt's pick again, without the answers that say they left the delivery charge out
  const left = new Set(notes.groups[0].ids);
  const careful = Object.fromEntries((['houston', 'dallas'] as Area[]).map((area) => [area, cheapestPick(references(loadPlans(area), area).map((r) => ({ ...r, answer: s.rows.find((x) => x.area === area && x.id === r.id)!.answer })), (r) => (left.has(`${r.area}/${r.id}`) ? null : r.answer))]));
  const line = (name: string, x: ReturnType<typeof score>) =>
    `| ${name} | ${x.answered.k} of ${x.labels} | ${shareText(x.within1)} | ${shareText(x.within5)} | ${x.medianDollarError === null ? "–" : usd(x.medianDollarError)} |`;
  const head = "| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |\n|---|---|---|---|---|";
  const two = (title: string, g: { plainPrompt: ReturnType<typeof score>; flatRule: ReturnType<typeof score> }) =>
    `**${title}**\n\n${head}\n${line("Plain prompt", g.plainPrompt)}\n${line("Label price × kWh", g.flatRule)}\n`;
  const pickLine = (name: string, p: ReturnType<typeof cheapestPick>) =>
    p ? `| ${name} | ${p.pick.provider}, ${p.pick.planName}${p.tied > 1 ? ` (${p.tied} tied)` : ""} | #${p.place} of ${p.of} | ${usd(p.extraPerYear)} |` : `| ${name} | no usable answer | – | – |`;
  const city = { houston: "Houston", dallas: "Dallas–Fort Worth" };
  const doc = `# What if you just paste the label into an AI?

Written by \`npx tsx scripts/plain-baseline.ts report\` from the saved files. Don't edit it by hand.

**Result: one plain prompt came within 1% of Wattch's yearly cost on ${shareText(all.plainPrompt.within1)} of the labels, and within 5% on ${shareText(all.plainPrompt.within5)}.**
Multiplying the label's own 1,000 kWh price by the kWh, with no AI, came within 1% on ${shareText(all.flatRule.within1)} and within 5% on ${shareText(all.flatRule.within5)}.

**So a plain prompt does well when Wattch didn't have to add a delivery charge (within 1% on ${s.groups.deliveryNotAdded.plainPrompt.within1.k} of ${s.groups.deliveryNotAdded.plainPrompt.within1.n}, ${pct(s.groups.deliveryNotAdded.plainPrompt.within1.rate)}). It falls to ${s.groups.deliveryAdded.plainPrompt.within1.k} of ${s.groups.deliveryAdded.plainPrompt.within1.n} (${pct(s.groups.deliveryAdded.plainPrompt.within1.rate)}) when it did, because the label doesn't print it; the label's own average price already includes delivery, so simple multiplying gets ${s.groups.deliveryAdded.flatRule.within1.k} of ${s.groups.deliveryAdded.flatRule.within1.n} there. Multiplying fails on plans with a usage credit or a minimum-use fee: ${s.groups.creditOrMinimumFee.flatRule.within1.k} of ${s.groups.creditOrMinimumFee.flatRule.within1.n}, against ${s.groups.creditOrMinimumFee.plainPrompt.within1.k} for the prompt.**

## Read this first
- **The answer key is Wattch's own engine**, checked against the three prices printed on each label. It is not a real bill.
- **Only plans Wattch could verify are in the test.** That favors Wattch, so this is not a score for Wattch. It only measures the plain prompt and the simple rules.
- The answer key counts autopay and paperless-billing credits, like the site does. ${s.autopayCreditPlans} plans have one, and the prompt doesn't mention them. Taking the year with or without those credits as right, the plain prompt is within 1% on ${shareText(all.plainPrompt.within1EitherWay)}.
- One model (\`${s.model}\`, the same one the app's reader uses), one prompt, one run. Another model, prompt or run could do better or worse.
- The labels are public, and I saw them while building Wattch. This is not a held-out set.
- I asked about all ${all.plainPrompt.labels} verified plans that have saved label text. Verified plans left out because no text was saved: ${s.verifiedWithoutText}.

## The prompt
Frozen in commit \`${s.promptCommit}\` with the scoring rules, before the first call (${s.firstCall}). Last reply: ${s.lastReply}.

\`\`\`text
${PROMPT}
\`\`\`

\`{label}\` is the full saved label text. \`{months}\` is the site's default home, ${HEADLINE_KWH.toLocaleString("en-US")} kWh a month on average, shaped like that city's year. The other settings were the API's defaults, with room for ${REQUEST.max_tokens.toLocaleString("en-US")} output tokens. Every label got one reply; a call was only sent again if no reply came back (${s.neededMoreTries} needed that). Replies cut off at the token limit: ${s.stops.max_tokens ?? 0}.

## All labels
A label with no usable number counts as a miss. The middle error is the median gap in dollars a year, over the labels that got a number.

${two("Both cities", s.groups.all)}
${two("Houston", s.groups.houston)}
${two("Dallas–Fort Worth", s.groups.dallas)}
The plain prompt was more than 1% too low on ${all.plainPrompt.tooLow} labels and more than 1% too high on ${all.plainPrompt.tooHigh}.

## Where it goes wrong
Groups picked before the run.

${two("Labels where the site did not have to add a delivery charge", s.groups.deliveryNotAdded)}
${two("Labels where the site had to add the area's delivery charge, taken from other verified labels (the prompt was not told it)", s.groups.deliveryAdded)}
${s.formField.labels} of those labels are filled-in forms whose numbers came out of the PDF as run-together text, so part of the trouble there is my text copy, not the model. On those ${s.formField.labels} alone, the plain prompt came within 1% on ${shareText(s.formField.within1)} and within 5% on ${shareText(s.formField.within5)}.

${two("Plans with a usage credit or a minimum-use fee", s.groups.creditOrMinimumFee)}
${two("Plans without either", s.groups.noCreditOrFee)}
## Why the ${missed.length} misses missed
I read these replies by hand after the run. Sorting them changes no score.

| What happened | Labels |
|---|---|
${notes.groups.map((g) => `| ${g.why} | ${g.ids.length} |`).join("\n")}
| **Total** | **${missed.length}** |

## The plan each one would call cheapest
Among the plans the site ranks in that city. "Extra" is Wattch's yearly cost for that pick minus Wattch's lowest yearly cost, so Wattch's own extra is $0 by definition.

${(["houston", "dallas"] as Area[]).map((a) => `**${city[a]}**\n\n| Who picks | Plan it calls cheapest | Real place | Extra a year |\n|---|---|---|---|\n${pickLine("Plain prompt", s.cheapest[a].plainPrompt)}\n${pickLine("Lowest advertised 1,000 kWh price", s.cheapest[a].lowestAdvertised)}\n${pickLine("Label price × kWh", s.cheapest[a].flatRule)}\n`).join("\n")}
This is one pick per city, so read it as an example, not a rate. The real #1 in both cities is a 3-month plan, priced as if its rate lasted all year.

The prompt's picks come from replies that say delivery is left out. Someone who read those warnings and skipped those ${left.size} answers would get: ${(['houston', 'dallas'] as Area[]).map((a) => `${city[a]}, ${careful[a]!.pick.provider} ${careful[a]!.pick.planName} (#${careful[a]!.place}, ${usd(careful[a]!.extraPerYear)} extra a year)`).join('; ')}.

## Speed and cost
- One plain call took ${(s.speed.medianMs / 1000).toFixed(1)} s at the median and ${(s.speed.p95Ms / 1000).toFixed(1)} s at the 95th percentile, with ${s.speed.workers.join(" / ")} calls at a time. The Mac was running other jobs too: load average ${s.speed.load.min}–${s.speed.load.max} (middle ${s.speed.load.median.toFixed(1)}).
- ${replyCost(s)}
- The saved accuracy study is a different job (the app's own reader): it started all ${s.savedStudy.labels} Houston labels within ${Math.round(s.savedStudy.seconds)} s with 6 at a time (first label start to last label start, run 1). The plain call's time is not the app reader's time.

## The labels the app's AI reader missed on its own
From the saved 3-run accuracy study: ${misses.misses} of ${misses.labels} labels were not verified in at least 2 of 3 runs. ${misses.verifiedLive} of those ${misses.misses} are verified in the site's data (read ${misses.dataRead}). This table only describes them; nothing in the reader was changed.

| Cause | Labels | One real plan (what the site does with it) | What the live app does with the group |
|---|---|---|---|
${misses.groups.map((g) => `| ${g.cause} | ${g.count} | ${g.example.provider}, ${g.example.planName}, ${city[g.example.area]} (${g.example.live}) | ${Object.entries(g.live).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join("; ")} |`).join("\n")}
| **Total** | **${misses.groups.reduce((n, g) => n + g.count, 0)}** | | |

## Files
- \`${REPLIES}\`: every raw reply with tokens, dollars and milliseconds
- \`${DIR}/summary.json\`: every number above, plus one row per plan
- \`${DIR}/misses.json\`: the ${misses.misses} missed labels, one row each
- \`${NOTES}\`: the misses of the plain prompt, sorted by hand
- \`${DIR}/run.log\` and \`sessions.json\`: what the run printed, with the commit it checked against
- \`src/lib/study/plainBaseline.ts\`: the prompt and the scoring rules
`;
  // a trial run in another folder never writes the real doc
  writeFileSync(args.includes("--out") ? `${DIR}/PLAIN-BASELINE.md` : "docs/PLAIN-BASELINE.md", doc);
  console.log(JSON.stringify({ ...s, rows: s.rows.length, sessions: s.sessions.length }, null, 1));
}

const replyCost = (s: ReturnType<typeof summarize>) =>
  `The whole run cost ${`$${s.cost.dollars.toFixed(4)}`}, or $${s.cost.perLabel.toFixed(5)} a label, at $${PRICE.inputPerM} in and $${PRICE.outputPerM} out per million tokens. The median reply used ${Math.round(s.cost.medianOutputTokens).toLocaleString("en-US")} output tokens, thinking included.`;

async function main() {
  if (args[0] === "run") return run();
  if (args[0] === "report") return report();
  throw new Error("use: run or report");
}

if (process.argv[1]?.endsWith("plain-baseline.ts")) main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
