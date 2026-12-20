/**
 * Writes extension/plans.js: the same data as /api/plans.json, as a script the extension loads (no fetch, no remote
 * code). Run after a data refresh: npx tsx scripts/extension-data.ts  (src/lib/extensionData.test.ts fails if it's stale)
 */
import { writeFileSync } from "node:fs";
import { extensionPlansJs } from "../src/lib/extensionData.node";

writeFileSync(new URL("../extension/plans.js", import.meta.url), extensionPlansJs());
console.log("wrote extension/plans.js");
