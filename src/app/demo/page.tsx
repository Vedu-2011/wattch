import type { Metadata } from "next";
import { Suspense } from "react";
import { Demo, DemoFromUrl, type DemoData } from "@/components/Demo";
import { cardUrl, pageMeta } from "@/lib/alternates";
import { heroStats } from "@/lib/hero";
import { clientPlans, snapshotInfo } from "@/lib/plans/data";
import { HEADLINE_KWH as KWH, headline } from "@/lib/headline";

export const metadata: Metadata = {
  ...pageMeta("/demo", {}, { title: "Wattch — demo", description: "A scripted walk-through of Wattch, for the video and the live pitch.", card: cardUrl({}) }),
  robots: { index: false },
};

/** A scripted walk-through for the video and the live pitch. Every number is computed here from data/plans.json. */
export default function DemoPage() {
  const plans = clientPlans();
  const r = headline(plans);
  const hero = heroStats(plans, KWH);
  const pick = r.pick!, best = r.best!;
  const credit = pick.plan.pricing!.credits.filter((c) => !c.conditional && c.minKwh > 0).sort((a, b) => b.dollars - a.dollars)[0];
  const data: DemoData = {
    kwh: KWH,
    total: snapshotInfo.total,
    verified: snapshotInfo.counts.verified ?? 0,
    withTrap: hero.withTrap,
    ranked: r.ranked.length,
    pick: { id: pick.plan.id, name: pick.plan.planName, provider: pick.plan.provider, sticker: pick.plan.ptc.k1000, annual: pick.annual, real: pick.avgCents, months: pick.months },
    best: { id: best.plan.id, name: best.plan.planName, provider: best.plan.provider, sticker: best.plan.ptc.k1000, annual: best.annual, real: best.avgCents },
    pickRank: r.pickRank,
    gap: r.gap,
    why: r.why,
    creditLine: credit?.minKwh ?? null,
  };
  // ?speed=slow is read in the browser (the page itself stays prerendered)
  return <Suspense fallback={<Demo d={data} />}><DemoFromUrl d={data} /></Suspense>;
}
