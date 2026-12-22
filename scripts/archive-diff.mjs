/**
 * How much the state's list moved between a saved read in data/archive/<date>/ and the current snapshot:
 * plans new on the list, plans gone, and plans whose advertised 500/1,000/2,000 kWh prices changed.
 * Usage: node scripts/archive-diff.mjs  (compares every archive folder with data/plans.json and data/plans-dallas.json)
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";

const load = (f) => new Map(JSON.parse(readFileSync(f, "utf8")).plans.map((p) => [p.meta.id, p.meta.ptc]));
function compare(old, now) {
  let added = 0, changed = 0, same = 0;
  for (const [id, v] of now) {
    const o = old.get(id);
    if (!o) added++;
    else if (o.k500 !== v.k500 || o.k1000 !== v.k1000 || o.k2000 !== v.k2000) changed++;
    else same++;
  }
  return { new: added, gone: [...old.keys()].filter((id) => !now.has(id)).length, changedPrice: changed, samePrice: same };
}
for (const [city, now, file] of [["houston", "data/plans.json", "plans.json"], ["dallas", "data/plans-dallas.json", "plans-dallas.json"]]) {
  for (const d of readdirSync("data/archive").sort()) {
    const f = `data/archive/${d}/${file}`;
    if (existsSync(f)) console.log(city, "vs", d, JSON.stringify(compare(load(f), load(now))));
  }
}
