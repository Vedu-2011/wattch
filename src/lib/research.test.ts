import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { clientPlans, labelCounts } from "@/lib/plans/data";
import { AREAS, type Area, parseCsv } from "@/lib/plans/ptc";
import { parseSnapshot } from "@/lib/plans/snapshot";
import { rank } from "@/lib/rank";
import { CODEBOOK, COLUMNS, DATASET, codebookCsv, csvField, researchCsv } from "@/lib/research";
import { RESEARCH_WORDS } from "@/lib/researchWords";

const AREA_KEYS = Object.keys(AREAS) as Area[];
const published = (area: Area) => {
  const [head, ...rows] = parseCsv(readFileSync(join(process.cwd(), "public", DATASET.files[area]), "utf8").replace(/^\uFEFF/, ""));
  return { head, rows, col: (name: string) => rows.map((r) => r[head.indexOf(name)]) };
};
const snap = (area: Area) => parseSnapshot(JSON.parse(readFileSync(AREAS[area].dataFile, "utf8")));

describe("research dataset (public/data/*.csv)", () => {
  it.each(AREA_KEYS)("%s: the published CSV is exactly what the export script makes from today's data file", (area) => {
    const onDisk = readFileSync(join(process.cwd(), "public", DATASET.files[area]), "utf8");
    expect(onDisk).toBe(researchCsv(snap(area).plans, area));
  });

  it.each(AREA_KEYS)("%s: one row per plan, ids unique", (area) => {
    const { rows, col } = published(area);
    expect(rows.length).toBe(labelCounts(area).total);
    expect(new Set(col("plan_id")).size).toBe(rows.length);
  });

  it.each(AREA_KEYS)("%s: verified / mismatch / could-not-read counts match labelCounts()", (area) => {
    const { col } = published(area);
    const c = labelCounts(area);
    const status = col("check_status");
    expect(status.filter((s) => s === "verified").length).toBe(c.verified);
    expect(status.filter((s) => s === "mismatch").length).toBe(c.mismatch);
    expect(status.filter((s) => s === "could not read").length).toBe(c.unread);
  });

  it.each(AREA_KEYS)("%s: the header is the codebook, in order, and every row is full width", (area) => {
    const { head, rows } = published(area);
    expect(head).toEqual(COLUMNS);
    for (const r of rows) expect(r.length).toBe(COLUMNS.length);
  });

  it.each(AREA_KEYS)("%s: yearly cost at 1,100 kWh = the site's own ranking, same plans, same dollars", (area) => {
    const { col } = published(area);
    const ids = col("plan_id"), cost = col("yearly_cost_1100_kwh_usd"), ranked = col("ranked");
    const site = rank(clientPlans(area), 1100, { seasons: true, includeConditional: true, area });
    expect(ranked.filter((r) => r === "yes").length).toBe(site.length);
    for (const r of site) expect(Number(cost[ids.indexOf(r.plan.id)])).toBeCloseTo(r.annual, 2);
    ids.forEach((_, i) => expect(cost[i] === "").toBe(ranked[i] === "no"));
  });

  it("codebook CSV lists every column once, with both languages", () => {
    const [head, ...rows] = parseCsv(readFileSync(join(process.cwd(), "public", DATASET.files.codebook), "utf8").replace(/^\uFEFF/, ""));
    expect(readFileSync(join(process.cwd(), "public", DATASET.files.codebook), "utf8")).toBe(codebookCsv());
    expect(head).toEqual(["column", "unit", "source", "description_en", "description_es"]);
    expect(rows.map((r) => r[0])).toEqual(COLUMNS);
    expect(new Set(COLUMNS).size).toBe(COLUMNS.length);
    for (const c of CODEBOOK) { expect(c.en.length).toBeGreaterThan(5); expect(c.es.length).toBeGreaterThan(5); }
  });

  it("every codebook column exists in both city CSVs", () => {
    for (const area of AREA_KEYS) for (const c of CODEBOOK) expect(published(area).head).toContain(c.column);
  });

  it("files start with a byte-order mark (Excel) and $0 fees are not tagged as traps", () => {
    expect(readFileSync(join(process.cwd(), "public", DATASET.files.houston), "utf8").startsWith("\uFEFF")).toBe(true);
    for (const area of AREA_KEYS) {
      const { col } = published(area);
      const fees = col("usage_fees"), tags = col("trap_types");
      fees.forEach((f, i) => { if (tags[i].split(" | ").includes("minfee")) expect([...f.matchAll(/\$([\d.]+)/g)].some((m) => Number(m[1]) > 0)).toBe(true); });
    }
  });

  it("quotes fields with commas and quotes", () => {
    expect(csvField('a,"b"')).toBe('"a,""b"""');
    expect(csvField("plain")).toBe("plain");
  });

  it("the page words have the same keys in English and Spanish", () => {
    expect(Object.keys(RESEARCH_WORDS.es).sort()).toEqual(Object.keys(RESEARCH_WORDS.en).sort());
    expect(RESEARCH_WORDS.es.toc.map(([id]) => id)).toEqual(RESEARCH_WORDS.en.toc.map(([id]) => id));
  });
});
