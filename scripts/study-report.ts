/**
 * Accuracy study, steps 2–4: turns data/study/runs/*.json into data/study/summary.json + data/study/spotcheck.json
 * and writes docs/ACCURACY.md from those numbers only. No AI calls, no spend.
 * Usage: npx tsx scripts/study-report.ts
 */
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import type { PlanRecord } from "../src/lib/plans/schema";
import { creditThresholds, FIELDS, type FieldName, sample, textCreditKwh, textFee, textTerm, wilson } from "../src/lib/study/stats";
import type { StudyRow, Verdict } from "./study";

const RUNS = 3;
const SEED = 20261222;
const SAMPLE_SIZE = 40;
const AREA_LIST: Area[] = ["houston", "dallas"];
type Rate = { k: number; n: number; rate: number; ciLow: number; ciHigh: number };
const rate = (k: number, n: number): Rate => {
  const ci = wilson(k, n);
  const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
  return { k, n, rate: r4(n ? k / n : 0), ciLow: r4(ci.low), ciHigh: r4(ci.high) };
};
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const ciText = (r: Rate) => `${pct(r.rate)} (${r.k} of ${r.n}; 95% CI ${pct(r.ciLow)}–${pct(r.ciHigh)})`;

async function loadRuns() {
  const byArea = {} as Record<Area, Map<string, StudyRow[]>>;
  const runMeta: { area: Area; run: number; model: string }[] = [];
  for (const area of AREA_LIST) {
    byArea[area] = new Map();
    for (let run = 1; run <= RUNS; run++) {
      const f = `data/study/runs/${area}-run${run}.json`;
      if (!existsSync(f)) throw new Error(`missing ${f}: run scripts/study.ts first`);
      const d = JSON.parse(await readFile(f, "utf8")) as { model: string; rows: StudyRow[] };
      runMeta.push({ area, run, model: d.model });
      for (const r of d.rows) byArea[area].set(r.id, [...(byArea[area].get(r.id) ?? []), r]);
    }
  }
  return { byArea, runMeta };
}

function cityStats(labels: Map<string, StudyRow[]>) {
  const all = [...labels.values()];
  const short = all.filter((rs) => rs.length !== RUNS);
  if (short.length) throw new Error(`${short.length} labels don't have all ${RUNS} runs (first: ${short[0][0]?.id}). Finish the study first.`);
  const perRun = Array.from({ length: RUNS }, (_, i) => {
    const counts: Record<Verdict, number> = { verified: 0, mismatch: 0, unreadable: 0 };
    for (const rs of all) counts[rs[i].verdict]++;
    return { run: i + 1, ...counts, verified_rate: rate(counts.verified, all.length) };
  });
  const verifiedCount = (rs: StudyRow[]) => rs.filter((r) => r.verdict === "verified").length;
  const majority = rate(all.filter((rs) => verifiedCount(rs) >= 2).length, all.length);
  const allThree = rate(all.filter((rs) => verifiedCount(rs) === RUNS).length, all.length);
  const anyRun = rate(all.filter((rs) => verifiedCount(rs) >= 1).length, all.length);
  const sameVerdict = rate(all.filter((rs) => rs.every((r) => r.verdict === rs[0].verdict)).length, all.length);
  // field agreement: labels the reader gave numbers for in all 3 runs
  const withNumbers = all.filter((rs) => rs.every((r) => r.pricing));
  const fields = Object.fromEntries(
    (Object.keys(FIELDS) as FieldName[]).map((f) => [f, rate(withNumbers.filter((rs) => rs.every((r) => FIELDS[f](r.pricing!) === FIELDS[f](rs[0].pricing!))).length, withNumbers.length)]),
  ) as Record<FieldName, Rate>;
  const allFields = rate(withNumbers.filter((rs) => (Object.keys(FIELDS) as FieldName[]).every((f) => rs.every((r) => FIELDS[f](r.pricing!) === FIELDS[f](rs[0].pricing!)))).length, withNumbers.length);
  // the one retry: every label-run whose first answer was not verified; the app retries after a price mismatch or a format error,
  // but stops at once when the read prices are not in the label text (so those misses get no retry)
  const flat = all.flat();
  const retried = flat.filter((r) => r.attempts === 2);
  const firstMiss = flat.filter((r) => r.attempts >= 1 && r.firstVerdict !== "verified");
  const retryFixed = retried.filter((r) => r.verdict === "verified");
  const disagree = all.filter((rs) => !rs.every((r) => r.verdict === rs[0].verdict))
    .map((rs) => ({ id: rs[0].id, provider: rs[0].provider, planName: rs[0].planName, verdicts: rs.map((r) => r.verdict) }));
  const neverVerified = all.filter((rs) => verifiedCount(rs) === 0)
    .map((rs) => ({ id: rs[0].id, provider: rs[0].provider, planName: rs[0].planName, verdicts: rs.map((r) => r.verdict), why: rs[0].message }));
  return {
    labels: all.length,
    perRun,
    verified_majority: majority,
    verified_all_runs: allThree,
    verified_any_run: anyRun,
    same_verdict_all_runs: sameVerdict,
    field_agreement: { labels: withNumbers.length, all_fields: allFields, ...fields },
    retry: { first_read_misses: firstMiss.length, retried: retried.length, fixed_by_retry: retryFixed.length, fixed_rate: rate(retryFixed.length, retried.length) },
    verdict_changed: disagree,
    never_verified: neverVerified,
  };
}

async function spotCheck(byArea: Record<Area, Map<string, StudyRow[]>>) {
  const pool: { area: Area; row: StudyRow }[] = [];
  for (const area of AREA_LIST) for (const rs of byArea[area].values()) if (rs[0].verdict === "verified") pool.push({ area, row: rs[0] });
  pool.sort((a, b) => `${a.area}:${a.row.id}`.localeCompare(`${b.area}:${b.row.id}`));
  const picked = sample(pool, SAMPLE_SIZE, SEED);
  type Check<R, C> = { reader: R; code: C; agree: boolean | null };
  const rows: { area: Area; id: string; provider: string; planName: string;
    contractLength: Check<number, number | null>;
    earlyExitFee: Check<{ dollars: number; perMonthRemaining: boolean }, ReturnType<typeof textFee>>;
    creditThreshold: { reader: number[]; codeKwhNearCredit: number[]; agree: boolean | null } }[] = [];
  for (const { area, row } of picked) {
    const text = await readFile(`${AREAS[area].textDir}/${row.id}.txt`, "utf8");
    const p = row.pricing!;
    const term = textTerm(text), fee = textFee(text), creditKwh = textCreditKwh(text);
    const thresholds = creditThresholds(p);
    const termOk = term === null ? null : term === p.termMonths;
    const feeOk = fee === null ? null : fee.dollars === p.earlyTerminationFee.dollars && (fee.dollars === 0 || fee.perMonthRemaining === p.earlyTerminationFee.perMonthRemaining);
    // a threshold the reader saw must be printed near "credit" (or as one below it: "less than 1,000 kWh" = credit from 1,000)
    const creditOk = thresholds.length === 0 ? null : thresholds.every((t) => creditKwh.includes(t) || creditKwh.includes(t - 1) || creditKwh.includes(t + 1));
    rows.push({
      area, id: row.id, provider: row.provider, planName: row.planName,
      contractLength: { reader: p.termMonths, code: term, agree: termOk },
      earlyExitFee: { reader: p.earlyTerminationFee, code: fee, agree: feeOk },
      creditThreshold: { reader: thresholds, codeKwhNearCredit: creditKwh, agree: creditOk },
    });
  }
  const tally = (k: "contractLength" | "earlyExitFee" | "creditThreshold") => {
    const checked = rows.filter((r) => r[k].agree !== null);
    return { checked: checked.length, agree: checked.filter((r) => r[k].agree).length, codeNotFound: rows.length - checked.length };
  };
  return {
    seed: SEED, sampleSize: picked.length, poolSize: pool.length,
    pool: "labels verified in run 1 (Houston + Dallas), sorted by area:id, shuffled with mulberry32(seed)",
    method: "Reader's run-1 numbers vs. numbers found by plain regex in the saved label text (src/lib/study/stats.ts). 'code: null' = the regex found nothing to compare, not a disagreement. Credit check only runs when the reader saw an unconditional usage credit.",
    tally: { contractLength: tally("contractLength"), earlyExitFee: tally("earlyExitFee"), creditThreshold: tally("creditThreshold") },
    disagreements: rows.filter((r) => r.contractLength.agree === false || r.earlyExitFee.agree === false || r.creditThreshold.agree === false),
    rows,
  };
}

/** Why the live site verifies labels this study didn't: read off each live record (tduFilled flag, parsedBy), not guessed. */
function productionGap(labels: Map<string, StudyRow[]>, plans: PlanRecord[], model: string) {
  const live = new Map(plans.map((p) => [p.meta.id, p]));
  const reasons: Record<string, number> = {};
  const studyOnlyWhy: Record<string, number> = {};
  let liveOnly = 0, studyOnly = 0;
  for (const [id, rs] of labels) {
    const p = live.get(id);
    if (!p) continue;
    const studyOk = rs.filter((r) => r.verdict === "verified").length >= 2;
    const liveOk = p.check.status === "verified";
    if (studyOk && !liveOk) {
      studyOnly++;
      const why = `live: ${p.check.status} — "${p.check.message}"`;
      studyOnlyWhy[why] = (studyOnlyWhy[why] ?? 0) + 1;
    }
    if (!liveOk || studyOk) continue;
    liveOnly++;
    const why = p.read.parsedBy !== model ? `code second chance: ${p.read.parsedBy}`
      : (p.check as { tduFilled?: boolean }).tduFilled ? "label prints no delivery charge; code fills in the utility's published one"
      : "the live AI read passed; the study reads did not";
    reasons[why] = (reasons[why] ?? 0) + 1;
  }
  return { verifiedLiveNotStudy: liveOnly, verifiedStudyNotLive: studyOnly, reasons, studyOnlyWhy };
}

async function main() {
  const { byArea, runMeta } = await loadRuns();
  const cities = Object.fromEntries(AREA_LIST.map((a) => [a, cityStats(byArea[a])])) as Record<Area, ReturnType<typeof cityStats>>;
  const merged = new Map<string, StudyRow[]>();
  for (const a of AREA_LIST) for (const [id, rs] of byArea[a]) merged.set(`${a}:${id}`, rs);
  const overall = cityStats(merged);
  let inT = 0, outT = 0, dollars = 0, calls = 0;
  for (const rs of merged.values()) for (const r of rs) for (const c of r.calls) { inT += c.inputTokens; outT += c.outputTokens; dollars += c.dollars; calls++; }
  const costLog = existsSync("data/study/cost-log.json") ? JSON.parse(await readFile("data/study/cost-log.json", "utf8")) as { dollars: number; calls: number }[] : [];
  const production = Object.fromEntries(await Promise.all(AREA_LIST.map(async (a) => {
    const d = JSON.parse(await readFile(AREAS[a].dataFile, "utf8")) as { builtAt: string; counts: Record<string, number>; plans: PlanRecord[] };
    return [a, { builtAt: d.builtAt, counts: d.counts, labels: d.plans.length, gap: productionGap(byArea[a], d.plans, runMeta[0].model) }];
  })));
  const summary = {
    builtAt: new Date().toISOString(),
    model: runMeta[0].model,
    runs: RUNS,
    source: "Label text saved on the Dec 22, 2026 data build (data/text, data/text-dallas). Same model, prompt and one-retry check as the app (src/lib/reader/parse.ts). AI reader only: no Anakin.io re-fetch, no code rescue.",
    cost: { calls, inputTokens: inT, outputTokens: outT, dollars: Math.round(dollars * 1e4) / 1e4, allSessionsDollars: Math.round(costLog.reduce((s, l) => s + l.dollars, 0) * 1e4) / 1e4, price: "Haiku 5.5 list price $0.10 / $0.50 per million input / output tokens" },
    overall,
    cities,
    production,
  };
  await writeFile("data/study/summary.json", JSON.stringify(summary, null, 1));
  const spot = await spotCheck(byArea);
  await writeFile("data/study/spotcheck.json", JSON.stringify(spot, null, 1));
  await writeFile("docs/ACCURACY.md", accuracyMd(summary, spot));
  console.log("headline", ciText(overall.verified_majority), "· same verdict", ciText(overall.same_verdict_all_runs), "· $", summary.cost.dollars);
}

type Summary = { model: string; runs: number; cost: { calls: number; inputTokens: number; outputTokens: number; dollars: number; allSessionsDollars: number; price: string };
  overall: ReturnType<typeof cityStats>; cities: Record<Area, ReturnType<typeof cityStats>>; production: Record<string, { builtAt: string; counts: Record<string, number>; labels: number; gap: ReturnType<typeof productionGap> }> };

function gapLines(s: Summary): string {
  return (["houston", "dallas"] as const).map((a) => {
    const g = s.production[a].gap;
    const city = AREAS[a].city;
    const rows = Object.entries(g.reasons).sort((x, y) => y[1] - x[1]).map(([why, n]) => `  - ${n}: ${why}`).join("\n");
    return `- **${city}: ${g.verifiedLiveNotStudy}** verified live, not in the study${rows ? `\n${rows}` : ""}\n  - the other way: ${g.verifiedStudyNotLive} verified in the study but not live${Object.entries(g.studyOnlyWhy).map(([why, n]) => `\n    - ${n}: ${why}`).join("")}`;
  }).join("\n");
}

function accuracyMd(s: Summary, spot: Awaited<ReturnType<typeof spotCheck>>): string {
  const o = s.overall, h = s.cities.houston, d = s.cities.dallas;
  const fieldRow = (name: string, f: FieldName) => `| ${name} | ${ciText(h.field_agreement[f])} | ${ciText(d.field_agreement[f])} | ${ciText(o.field_agreement[f])} |`;
  const runRow = (label: string, c: ReturnType<typeof cityStats>) => c.perRun.map((r) => `| ${label} | ${r.run} | ${r.verified} | ${r.mismatch} | ${r.unreadable} | ${ciText(r.verified_rate)} |`).join("\n");
  const t = spot.tally;
  const fmtFee = (f: { dollars: number; perMonthRemaining: boolean } | null) => (f ? `$${f.dollars}${f.perMonthRemaining ? "/month left" : ""}` : "not found");
  const dis = spot.disagreements.length
    ? spot.disagreements.map((r) => `| ${r.area} | ${r.provider} — ${r.planName} | ${r.contractLength.agree === false ? `reader ${r.contractLength.reader} mo, text ${r.contractLength.code} mo` : "ok"} | ${r.earlyExitFee.agree === false ? `reader ${fmtFee(r.earlyExitFee.reader)}, text ${fmtFee(r.earlyExitFee.code)}` : "ok"} | ${r.creditThreshold.agree === false ? `reader ${r.creditThreshold.reader.join(", ")} kWh, text near "credit": ${r.creditThreshold.codeKwhNearCredit.join(", ") || "none"}` : "ok"} |`).join("\n")
    : "| — | none | | | |";
  const never = o.never_verified.map((r) => `- ${r.provider} — ${r.planName}: ${r.verdicts.join(" / ")} (${r.why})`).join("\n");
  const changed = o.verdict_changed.map((r) => `- ${r.provider} — ${r.planName}: ${r.verdicts.join(" → ")}`).join("\n");
  return `# How accurate is Wattch's label reader?

_Generated by \`scripts/study-report.ts\` from \`data/study/\`. Every number below comes from those files; nothing is typed by hand._

## What I tested
Wattch's AI (${s.model}) reads each plan's Electricity Facts Label. Then plain code rebuilds the label's three printed
average prices (500, 1,000 and 2,000 kWh) from what the AI read. If all three match within a tenth of a cent, the plan is
**verified**. If they don't match, the AI gets one retry with the exact numbers that were off.

For this study I re-read **every** saved Houston and Dallas label **${s.runs} separate times** with the same model, prompt and
retry the app uses. Each read was a fresh API call.

## Headline
- **Verified (in at least 2 of ${s.runs} runs): ${ciText(o.verified_majority)}**
- Verified in all ${s.runs} runs: ${ciText(o.verified_all_runs)}
- Same verdict in all ${s.runs} runs: ${ciText(o.same_verdict_all_runs)}
- Every compared field identical in all ${s.runs} runs (labels with numbers every run): ${ciText(o.field_agreement.all_fields)}

| | Houston | Dallas | Both |
|---|---|---|---|
| Verified (2 of 3 runs) | ${ciText(h.verified_majority)} | ${ciText(d.verified_majority)} | ${ciText(o.verified_majority)} |
| Verified (all 3 runs) | ${ciText(h.verified_all_runs)} | ${ciText(d.verified_all_runs)} | ${ciText(o.verified_all_runs)} |
| Same verdict all 3 runs | ${ciText(h.same_verdict_all_runs)} | ${ciText(d.same_verdict_all_runs)} | ${ciText(o.same_verdict_all_runs)} |

## Each run
| City | Run | Verified | Mismatch | Unreadable | Verified rate |
|---|---|---|---|---|---|
${runRow("Houston", h)}
${runRow("Dallas", d)}

## Do the runs read the same numbers?
Only labels where the AI returned numbers in all ${s.runs} runs (Houston ${h.field_agreement.labels}, Dallas ${d.field_agreement.labels}).

| Field | Houston | Dallas | Both |
|---|---|---|---|
${fieldRow("Energy charge", "energyCharge")}
${fieldRow("Base charge", "baseCharge")}
${fieldRow("Credits + thresholds", "credits")}
${fieldRow("Delivery (TDU) charges", "tduCharges")}
${fieldRow("Contract length", "contractLength")}
${fieldRow("Early-exit fee", "earlyExitFee")}

## Does the one retry help?
Across all ${s.runs} runs, the first read missed ${o.retry.first_read_misses} times. ${o.retry.retried} of those got the retry
(the app retries after a price mismatch or an answer in the wrong format; a first read whose prices weren't in the label text stops right away, with no retry). The retry fixed
**${ciText(o.retry.fixed_rate)}**.

## Spot check beyond the 3 prices (code only, no AI)
${spot.sampleSize} labels picked at random (seed **${spot.seed}**) from the ${spot.poolSize} labels verified in run 1. For each, plain
regex code read the saved label text and compared contract length, early-exit fee and credit threshold to what the AI read.

| Field | Compared | Agree | Code found nothing to compare |
|---|---|---|---|
| Contract length | ${t.contractLength.checked} | ${t.contractLength.agree} | ${t.contractLength.codeNotFound} |
| Early-exit fee | ${t.earlyExitFee.checked} | ${t.earlyExitFee.agree} | ${t.earlyExitFee.codeNotFound} |
| Credit threshold (only plans with a usage credit) | ${t.creditThreshold.checked} | ${t.creditThreshold.agree} | ${t.creditThreshold.codeNotFound} |

Every disagreement, row by row:

| City | Plan | Contract length | Early-exit fee | Credit threshold |
|---|---|---|---|---|
${dis}

Full rows: \`data/study/spotcheck.json\`.

## Labels whose verdict changed between runs
${changed || "- none"}

## Labels never verified in any run
${never || "- none"}

## What it cost
${s.cost.calls} reader calls, ${s.cost.inputTokens.toLocaleString("en-US")} input + ${s.cost.outputTokens.toLocaleString("en-US")} output tokens = **$${s.cost.dollars.toFixed(2)}**
(${s.cost.price}; from each call's own usage numbers). Every logged session in \`data/study/cost-log.json\`, including a 4-label test run first: $${s.cost.allSessionsDollars.toFixed(2)}.

## Why the live site verifies more
The live site verifies Houston ${s.production.houston.counts.verified ?? 0} of ${s.production.houston.labels} and Dallas ${s.production.dallas.counts.verified ?? 0} of ${s.production.dallas.labels} (Dec 22 build). This study tests the AI reader alone,
with no code second chances. Labels the live site verifies but this study did not (in 2 of ${s.runs} runs), and why, read off each live record:

${gapLines(s)}

## Limits (read these)
- This tests the AI reader alone, so its rate is lower than the live site's (see above).
- Labels whose PDF had no readable text (numbers in form fields or images) count as **unreadable** here. The app sends
  those to Anakin.io to render; this study did not.
- "Verified" means the three printed averages rebuild exactly. It proves the price math, not every word on the label.
  The spot check covers 3 more fields on ${spot.sampleSize} labels only, and its regex can miss odd layouts ("code found nothing").
  Both the AI and the regex read the same saved text, so a match shows the AI copied what the label prints, not that the
  label itself is right.
- ${s.runs} runs of one model on one day. Confidence intervals are 95% Wilson intervals, treating each label as one trial.
  The ${s.runs} runs of one label are not independent, so per-run intervals are not combined.
`;
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
