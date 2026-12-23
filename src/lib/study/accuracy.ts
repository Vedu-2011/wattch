/** The numbers the /how "How accurate is the reader?" box shows, taken straight from the study files (data/study). */
import summary from "../../../data/study/summary.json";
import spot from "../../../data/study/spotcheck.json";
import { wilson } from "./stats";

export type Interval = { k: number; n: number; rate: number; ciLow: number; ciHigh: number };
/** A rate with its 95% Wilson range, worked out here from the two counts. */
export function interval(k: number, n: number): Interval {
  const { low, high } = wilson(k, n);
  return { k, n, rate: n ? k / n : 0, ciLow: low, ciHigh: high };
}

export type StudySummary = {
  runs: number;
  cost: { dollars: number };
  overall: { labels: number; verified_majority: Interval; same_verdict_all_runs: Interval };
};
export type StudySpot = { sampleSize: number; tally: Record<"contractLength" | "earlyExitFee", { checked: number; agree: number }> };

export type AccuracyFacts = {
  runs: number;
  labels: number;
  verified: Interval;
  sameVerdict: Interval;
  spotSample: number;
  spotTerm: { agree: number; checked: number };
  spotFee: { agree: number; checked: number };
  dollars: number;
};

export function accuracyFacts(s: StudySummary = summary as StudySummary, p: StudySpot = spot as StudySpot): AccuracyFacts {
  return {
    runs: s.runs,
    labels: s.overall.labels,
    verified: s.overall.verified_majority,
    sameVerdict: s.overall.same_verdict_all_runs,
    spotSample: p.sampleSize,
    spotTerm: { agree: p.tally.contractLength.agree, checked: p.tally.contractLength.checked },
    spotFee: { agree: p.tally.earlyExitFee.agree, checked: p.tally.earlyExitFee.checked },
    dollars: s.cost.dollars,
  };
}

/** 0.9651 → "96.5%" */
export const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
