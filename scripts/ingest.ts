/**
 * Reads every plan's fine print in one area and writes its data file (Houston: data/plans.json).
 * Usage: ANTHROPIC_API_KEY=... [ANAKIN_API_KEY=...] npx tsx scripts/ingest.ts [--area houston|dallas] [--limit N] [--only id,id]
 * Re-runs are cheap: a plan whose fine print hasn't changed (same sha256) is not read again.
 */
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { AREAS, areaPlans, asArea, PTC_CSV_URL } from "../src/lib/plans/ptc";
import { anakinRead, fetchEfl } from "../src/lib/reader/fetchEfl";
import { parseEfl, READER_MODEL } from "../src/lib/reader/parse";
import { explainMismatch, rescue, tduCandidates, type ManualRead } from "../src/lib/reader/rescue";
import type { PlanPricing, PlanRecord } from "../src/lib/plans/schema";

const args = process.argv.slice(2);
const limit = args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : Infinity;
let only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(",")) : null;
const apiKey = process.env.ANTHROPIC_API_KEY ?? "";
const anakinKey = process.env.ANAKIN_API_KEY;
const area = asArea(args.includes("--area") ? args[args.indexOf("--area") + 1] : "houston");
const { dataFile: out, textDir, city } = AREAS[area];

async function main() {
  const csv = await (await fetch(PTC_CSV_URL, { signal: AbortSignal.timeout(60000) })).text();
  if (args.includes("--redo-failed") && existsSync(out)) {
    const prev = JSON.parse(await readFile(out, "utf8")).plans as PlanRecord[];
    only = new Set(prev.filter((p) => p.check.status !== "verified").map((p) => p.meta.id));
  }
  const metas = areaPlans(csv, area).filter((m) => !only || only.has(m.id)).slice(0, limit);
  const old: Record<string, PlanRecord> = existsSync(out)
    ? Object.fromEntries((JSON.parse(await readFile(out, "utf8")).plans as PlanRecord[]).map((p) => [p.meta.id, p]))
    : {};
  await mkdir(textDir, { recursive: true });
  console.log(`${metas.length} ${city} plans on Power to Choose right now → ${out}`);
  let inT = 0, outT = 0, done = 0;
  const results: PlanRecord[] = [];
  const drafts = new Map<string, PlanPricing>();
  const queue = [...metas];
  async function worker() {
    for (let m = queue.shift(); m; m = queue.shift()) {
      const fetchedAt = new Date().toISOString();
      let rec: PlanRecord;
      try {
        let f = await fetchEfl(m.eflUrl, { anakinKey });
        await writeFile(`${textDir}/${m.id}.txt`, f.text);
        const prev = old[m.id];
        if (prev && prev.read.sha256 === f.sha256 && prev.pricing && !args.includes("--force")) {
          rec = { ...prev, meta: m };
        } else if (!apiKey) {
          rec = { meta: m, pricing: null, read: { fetchedAt, via: f.via, sha256: f.sha256, parsedBy: "none", readMs: f.ms },
            check: { status: "unread", rows: [], message: "Fetched, not read yet." } };
        } else {
          const t0 = Date.now();
          let r = await parseEfl(apiKey, f.text);
          if (!r.pricing && f.via === "direct" && /aren't readable/.test(r.message)) {
            // e.g. numbers inside PDF form fields: let Anakin.io render the page like a browser and read that instead
            try {
              f = await anakinRead(m.eflUrl, Date.now(), anakinKey);
              await writeFile(`${textDir}/${m.id}.txt`, f.text);
              const r2 = await parseEfl(apiKey, f.text);
              r = { ...r2, inputTokens: r.inputTokens + r2.inputTokens, outputTokens: r.outputTokens + r2.outputTokens };
            } catch { /* keep the first result */ }
          }
          inT += r.inputTokens; outT += r.outputTokens;
          if (r.draft) drafts.set(m.id, r.draft);
          rec = { meta: m, pricing: r.pricing, read: { fetchedAt, via: f.via, sha256: f.sha256, parsedBy: READER_MODEL, readMs: f.ms + (Date.now() - t0) },
            check: { status: r.pricing ? (r.ok ? "verified" : "mismatch") : "unread", rows: r.rows, message: r.message } };
        }
      } catch (e) {
        rec = { meta: m, pricing: null, read: { fetchedAt, via: "direct", sha256: "", parsedBy: "none", readMs: 0 },
          check: { status: "unread", rows: [], message: e instanceof Error ? e.message : "Couldn't read this one." } };
      }
      results.push(rec);
      done++;
      console.log(`${String(done).padStart(3)}/${metas.length} ${rec.check.status.padEnd(8)} ${rec.read.via.padEnd(6)} ${m.provider} — ${m.planName}${rec.check.status !== "verified" ? "  · " + rec.check.message : ""}`);
    }
  }
  // Anakin.io rate-limits bursts (429), so keep it gentle: --workers N (default 3)
  const workers = args.includes("--workers") ? Number(args[args.indexOf("--workers") + 1]) : 3;
  await Promise.all(Array.from({ length: workers }, worker));
  // second chances (no AI spend): Power to Choose averages, form-field reader, hand-reads, CenterPoint delivery fill
  const tdu = tduCandidates([...results, ...Object.values(old)]);
  const manual = new Map<string, ManualRead>();
  if (area === "houston" && existsSync("data/manual")) for (const f of await readdir("data/manual")) {
    const mr = JSON.parse(await readFile(`data/manual/${f}`, "utf8")) as ManualRead;
    manual.set(mr.id, mr);
  }
  for (const r of results) {
    if (r.check.status === "verified" || !existsSync(`${textDir}/${r.meta.id}.txt`)) continue;
    const text = await readFile(`${textDir}/${r.meta.id}.txt`, "utf8");
    const fix = rescue(r, text, tdu, manual.get(r.meta.id), drafts.get(r.meta.id), AREAS[area].utility);
    if (!fix) {
      if (r.check.status === "mismatch") Object.assign(r, explainMismatch(text, r));
      continue;
    }
    r.pricing = fix.pricing;
    r.read = { ...r.read, parsedBy: fix.parsedBy };
    r.check = { status: "verified", rows: fix.rows, message: fix.message, ...(fix.tduFilled ? { tduFilled: true } : {}) };
    console.log(`rescued ✓ ${r.meta.provider} — ${r.meta.planName} (${fix.parsedBy})`);
  }
  // keep plans we didn't touch this run (when using --only/--limit)
  for (const [id, p] of Object.entries(old)) if (!results.find((r) => r.meta.id === id) && (only || limit !== Infinity)) results.push(p);
  results.sort((a, b) => a.meta.provider.localeCompare(b.meta.provider) || a.meta.planName.localeCompare(b.meta.planName));
  const counts = results.reduce<Record<string, number>>((c, r) => ((c[r.check.status] = (c[r.check.status] ?? 0) + 1), c), {});
  await writeFile(out, JSON.stringify({ builtAt: new Date().toISOString(), source: PTC_CSV_URL, model: READER_MODEL, counts, plans: results }, null, 1));
  console.log("counts", counts, `tokens in ${inT} out ${outT}`, `≈ $${((inT * 0.1 + outT * 0.5) / 1e6).toFixed(3)} at Haiku list price`);
}
main().catch((e) => { console.error(e); process.exit(1); });
