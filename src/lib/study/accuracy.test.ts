import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import summary from "../../../data/study/summary.json";
import spot from "../../../data/study/spotcheck.json";
import { accuracyFacts, interval, pct } from "./accuracy";
import { wilson } from "./stats";
import { AccuracyBox } from "@/components/AccuracyBox";
import { HOW_WORDS } from "@/lib/howWords";
import { labelCounts } from "@/lib/plans/data";
import { AREAS } from "@/lib/plans/ptc";

vi.mock("server-only", () => ({}));

describe("the /how accuracy box", () => {
  const f = accuracyFacts();

  it("shows exactly the study file's numbers", () => {
    expect(f.runs).toBe(summary.runs);
    expect(f.labels).toBe(summary.overall.labels);
    expect(f.verified).toEqual(summary.overall.verified_majority);
    expect(f.sameVerdict).toEqual(summary.overall.same_verdict_all_runs);
    expect(f.spotSample).toBe(spot.sampleSize);
    expect(f.spotTerm).toEqual({ agree: spot.tally.contractLength.agree, checked: spot.tally.contractLength.checked });
    expect(f.spotFee).toEqual({ agree: spot.tally.earlyExitFee.agree, checked: spot.tally.earlyExitFee.checked });
    expect(f.dollars).toBe(summary.cost.dollars);
  });

  it("the CI in the file is the Wilson interval of its own k and n", () => {
    for (const r of [f.verified, f.sameVerdict]) {
      const w = wilson(r.k, r.n);
      expect(r.rate).toBeCloseTo(r.k / r.n, 3);
      expect(r.ciLow).toBeCloseTo(w.low, 3);
      expect(r.ciHigh).toBeCloseTo(w.high, 3);
      expect(r.n).toBe(f.labels);
    }
  });

  it("puts the numbers into the EN and ES text", () => {
    for (const lang of ["en", "es"] as const) {
      const t = HOW_WORDS[lang];
      const ci = t.accCi(pct(f.verified.ciLow), pct(f.verified.ciHigh), f.verified.k, f.verified.n);
      expect(ci).toContain(pct(f.verified.ciLow));
      expect(ci).toContain(String(f.verified.n));
      expect(t.accIntro(f.labels, f.runs)).toContain(String(f.labels));
    }
  });

  it("ranges worked out from the counts print the same as the study file's own", () => {
    for (const r of [f.verified, f.sameVerdict]) {
      const i = interval(r.k, r.n);
      expect([pct(i.rate), pct(i.ciLow), pct(i.ciHigh)]).toEqual([pct(r.rate), pct(r.ciLow), pct(r.ciHigh)]);
    }
  });

  it("the write-up's three rows (Dec 22 read): AI alone, Houston pipeline, Dallas pipeline", () => {
    const row = (k: number, n: number) => { const i = interval(k, n); return [k, n, pct(i.rate), pct(i.ciLow), pct(i.ciHigh)]; };
    const h = labelCounts("houston"), d = labelCounts("dallas");
    expect(row(f.verified.k, f.verified.n)).toEqual([255, 342, "74.6%", "69.7%", "78.9%"]);
    expect(row(h.verified, h.total)).toEqual([157, 172, "91.3%", "86.1%", "94.6%"]);
    expect(row(d.verified, d.total)).toEqual([152, 170, "89.4%", "83.9%", "93.2%"]);
    expect(h.total + d.total).toBe(f.verified.n); // as many labels on the live side as in the study
  });

  it("/how puts the AI alone beside the whole pipeline, with ranges and one sentence on why they differ (EN + ES)", () => {
    for (const lang of ["en", "es"] as const) {
      const t = HOW_WORDS[lang];
      const text = renderToStaticMarkup(AccuracyBox({ lang })).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
      const rows: [number, number, string][] = [[f.verified.k, f.verified.n, t.accVerified(f.runs)]];
      for (const a of ["houston", "dallas"] as const) { const c = labelCounts(a); rows.push([c.verified, c.total, t.accLive(AREAS[a].city)]); }
      let at = text.indexOf(t.accAloneH);
      expect(at).toBeGreaterThan(-1);
      for (const [k, n, label] of rows) {
        const i = interval(k, n);
        const shown = text.indexOf(`${pct(i.rate)} ${label} ${t.accCi(pct(i.ciLow), pct(i.ciHigh), k, n)}`);
        expect(shown, label).toBeGreaterThan(at);
        at = shown;
      }
      expect(text.indexOf(t.accLiveH)).toBeLessThan(at);
      expect(text).toContain(t.accWhy);
      expect(t.accWhy.match(/\.(\s|$)/g)).toHaveLength(1);
      expect(t.s3t).toMatch(/live site|sitio en vivo/); // the diagram's count is labeled as the live one
      expect(t.accVerified(f.runs)).toMatch(/AI's reading alone|solo con la lectura de la IA/);
    }
  });
});
