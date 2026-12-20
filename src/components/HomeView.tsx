import { Suspense } from "react";
import { texasDay } from "@/lib/when";
import { type AreaHero, HomeHero, HomeHeroFromUrl } from "@/components/HomeHero";
import { StickyCta } from "@/components/StickyCta";
import { HEADLINE_KWH } from "@/lib/headline";
import { heroStats } from "@/lib/hero";
import { heroLabel } from "@/lib/heroLabel";
import { type Lang, words } from "@/lib/i18n";
import { areaInfo, clientPlans, labelText } from "@/lib/plans/data";
import type { Area } from "@/lib/plans/ptc";

/** The home page in English (/) or Spanish (/es). Numbers for both areas come from the data files; Houston shows first. */
export function HomeView({ lang }: { lang: Lang }) {
  const w = words(lang);
  const heroFor = (area: Area): AreaHero => {
    const info = areaInfo(area);
    const plans = clientPlans(area);
    const hero = heroStats(plans, HEADLINE_KWH, 5, lang, area);
    const top = hero.cards[0];
    const label = top ? heroLabel(plans, top.id, HEADLINE_KWH, area, labelText(top.id)) : null;
    return {
      total: info.total, read: hero.read, verified: info.counts.verified ?? 0, withTrap: hero.withTrap, cards: hero.cards,
      date: texasDay(info.builtAt, lang), label, kwh: HEADLINE_KWH,
    };
  };
  const heroes = { houston: heroFor("houston"), dallas: heroFor("dallas") };
  return (
    <div lang={lang} className="mx-auto max-w-6xl px-5 pt-8 sm:pt-14">
      <Suspense fallback={<HomeHero lang={lang} heroes={heroes} />}><HomeHeroFromUrl lang={lang} heroes={heroes} /></Suspense>
      <StickyCta label={w.stickyCta} />
    </div>
  );
}
