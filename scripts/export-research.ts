/**
 * Writes the open dataset for /research from the Dec 22 data files — never edit the CSVs by hand.
 *   public/data/wattch-efl-dec22-houston.csv · -dallas.csv · -codebook.csv
 * One row per plan; columns and their meaning live in src/lib/research.ts (CODEBOOK).
 * Usage: npx tsx scripts/export-research.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AREAS, type Area } from "../src/lib/plans/ptc";
import { parseSnapshot } from "../src/lib/plans/snapshot";
import { DATASET, codebookCsv, researchCsv } from "../src/lib/research";

const out = join(process.cwd(), "public");
mkdirSync(join(out, "data"), { recursive: true });

for (const area of Object.keys(AREAS) as Area[]) {
  const snap = parseSnapshot(JSON.parse(readFileSync(AREAS[area].dataFile, "utf8")));
  const day = snap.builtAt.slice(0, 10);
  if (day !== DATASET.readDate) {
    console.error(`${AREAS[area].dataFile} was built on ${day}, but the dataset is named for ${DATASET.readDate}. Rename DATASET in src/lib/research.ts first.`);
    process.exit(1);
  }
  const file = join(out, DATASET.files[area]);
  writeFileSync(file, researchCsv(snap.plans, area));
  console.log(`${AREAS[area].city}: ${snap.plans.length} plans → ${file}`);
}
writeFileSync(join(out, DATASET.files.codebook), codebookCsv());
console.log(`codebook → ${join(out, DATASET.files.codebook)}`);
