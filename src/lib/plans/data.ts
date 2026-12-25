import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import raw from "../../../data/plans.json";
import rawDallas from "../../../data/plans-dallas.json";
import { AREAS, type Area } from "./ptc";
import type { PlanRecord } from "./schema";
import { parseSnapshot } from "./snapshot";
import { toClientPlan } from "@/lib/headline";
import { type ClientPlan, rankable } from "@/lib/rank";
import { signupUrl } from "@/lib/switchKit";
import type { LabelCounts } from "@/lib/countWords";

// zod-checked once per server start; a broken file throws here and the visitor sees app/global-error.tsx
const snaps: Record<Area, ReturnType<typeof parseSnapshot>> = { houston: parseSnapshot(raw), dallas: parseSnapshot(rawDallas) };
const snap = snaps.houston;

const info = (s: ReturnType<typeof parseSnapshot>) => ({ builtAt: s.builtAt, source: s.source, model: s.model, counts: s.counts, total: s.plans.length });
/** Houston (the main area): when it was read and how many labels add up. */
export const snapshotInfo = info(snap);
export const areaInfo = (area: Area) => info(snaps[area]);

/**
 * How many plans were listed, checked, and left out — counted from each plan's own check result, so it can't
 * disagree with the plans. Header, home, /how and the share card all read this one function (src/lib/countWords.ts).
 */
export function labelCounts(area: Area): LabelCounts {
  const plans = snaps[area].plans;
  const n = (st: PlanRecord["check"]["status"]) => plans.filter((p) => p.check.status === st).length;
  return { total: plans.length, verified: n("verified"), unread: n("unread"), mismatch: n("mismatch") };
}

export type UnrankedPlan = {
  id: string; planName: string; provider: string; reason: "unread" | "mismatch";
  /** mismatch only: the label price furthest from Wattch's math — how far off (cents/kWh) and at which usage */
  off?: { cents: number; kwh: number };
};

/** Every plan whose label couldn't be read or didn't add up, with the reason. Shown on /how. */
export function unrankedPlans(area: Area): UnrankedPlan[] {
  return snaps[area].plans.filter((p) => p.check.status !== "verified").map((p) => {
    const base = { id: p.meta.id, planName: p.meta.planName, provider: p.meta.provider };
    if (p.check.status === "unread") return { ...base, reason: "unread" as const };
    const worst = p.check.rows.reduce<{ cents: number; kwh: number } | undefined>((w, r) => {
      const cents = Math.round(Math.abs(r.printed - r.ours) * 100) / 100;
      return !w || cents > w.cents ? { cents, kwh: r.kwh } : w;
    }, undefined);
    return { ...base, reason: "mismatch" as const, off: worst };
  }).sort((a, b) => (a.reason === b.reason ? 0 : a.reason === "mismatch" ? -1 : 1));
}

/** The /how diagram's numbers for one area, straight from its snapshot. */
export function pipelineCounts(area: Area) {
  const s = snaps[area];
  const n = (k: string) => s.counts[k] ?? 0;
  return { total: s.plans.length, read: s.plans.length - n("unread"), verified: n("verified"), mismatch: n("mismatch"), unread: n("unread"), ranked: rankable(clientPlans(area)).length };
}

/**
 * What the browser needs to rank and price every plan in one area — nothing more (no label text, check rows, links
 * or AI notes; the plan page reads those on the server). Keeps /wall's HTML small.
 */
export function clientPlans(area: Area = "houston"): ClientPlan[] {
  return snaps[area].plans.map(toClientPlan);
}

/**
 * Each ranked plan's sign-up page (the provider's own enroll link from Power to Choose, always https), for the
 * result page's "Switch for me" button, plus its fine-print (EFL) link for the reminder file. Only rankable plans, so the wall's HTML stays small.
 */
export function signupLinks(area: Area = "houston"): Record<string, { signup: string; efl: string }> {
  const ranked = new Set(rankable(clientPlans(area)).map((p) => p.id));
  return Object.fromEntries(snaps[area].plans.filter((p) => ranked.has(p.meta.id)).map((p) => [p.meta.id, { signup: signupUrl(p.meta), efl: p.meta.eflUrl }]));
}

/** Which area a plan id belongs to (ids are Power to Choose's, unique across areas). */
export function areaOf(id: string): Area | undefined {
  return (Object.keys(snaps) as Area[]).find((a) => snaps[a].plans.some((p) => p.meta.id === id));
}

/** The label text exactly as the reader saw it (data/text/<id>.txt, or that area's folder), or null if we don't have it. */
export function labelText(id: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return null;
  const area = areaOf(id);
  if (!area) return null;
  try {
    return readFileSync(join(process.cwd(), AREAS[area].textDir, `${id}.txt`), "utf8");
  } catch {
    return null;
  }
}

/** A plan name from a link, but only if it's a real plan's name. Anything else is dropped, so a link can't put its own words on a page. */
export function knownPlanName(name: string | null | undefined): string | undefined {
  return name && (Object.keys(snaps) as Area[]).some((a) => snaps[a].plans.some((p) => p.meta.planName === name)) ? name : undefined;
}

export function planById(id: string): PlanRecord | undefined {
  for (const a of Object.keys(snaps) as Area[]) {
    const p = snaps[a].plans.find((x) => x.meta.id === id);
    if (p) return p;
  }
  return undefined;
}
