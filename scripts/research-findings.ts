/**
 * Works out the "What the data shows" numbers on /research from the published CSVs → data/study/findings.json.
 * Never edit that file by hand: rerun this after scripts/export-research.ts. Free, no network, no AI.
 * Usage: npx tsx scripts/research-findings.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeFindings } from "../src/lib/findings";
import { DATASET } from "../src/lib/research";

const read = (href: string) => readFileSync(join(process.cwd(), "public", href), "utf8");
const { houston, dallas } = DATASET.files;
const out = computeFindings({ houston: read(houston), dallas: read(dallas) }, [`public${houston}`, `public${dallas}`]);
writeFileSync(join(process.cwd(), "data/study/findings.json"), JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify(out, null, 1));
