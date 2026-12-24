import { texasDay } from "@/lib/when";
import { type AreaHero, HomeHero } from "@/components/HomeHero";
import { StickyCta } from "@/components/StickyCta";
import { actionBox } from "@/components/home/actionData";
import { HEADLINE_KWH } from "@/lib/headline";
import { heroStats } from "@/lib/hero";
import { heroLabel } from "@/lib/heroLabel";
import { type Lang, words } from "@/lib/i18n";
import { areaInfo, clientPlans, labelCounts, labelText } from "@/lib/plans/data";
import { AREAS, type Area } from "@/lib/plans/ptc";

/** The home page in English (/) or Spanish (/es). Numbers for both areas come from the data files; Houston shows first. */
export function HomeView({ lang }: { lang: Lang }) {
  const w = words(lang);
  const boxes = { houston: actionBox("houston"), dallas: actionBox("dallas") };
  const heroFor = (area: Area): AreaHero => {
    const info = areaInfo(area);
    const plans = clientPlans(area);
    const hero = heroStats(plans, HEADLINE_KWH, 5, lang, area);
    const top = hero.cards[0];
    const label = top ? heroLabel(plans, top.id, HEADLINE_KWH, area, labelText(top.id)) : null;
    // the plan the headline is about: its label is the first screen's picture
    const pickId = boxes[area].headline.pickId;
    const sample = pickId ? heroLabel(plans, pickId, HEADLINE_KWH, area, labelText(pickId)) : null;
    return {
      counts: labelCounts(area), city: AREAS[area].city, withTrap: hero.withTrap, cards: hero.cards,
      date: texasDay(info.builtAt, lang), label, kwh: HEADLINE_KWH, sample,
    };
  };
  const heroes = { houston: heroFor("houston"), dallas: heroFor("dallas") };
  return (
    <div lang={lang} className="hx-page">
      <HomeHero lang={lang} heroes={heroes} boxes={boxes} />
      <StickyCta label={w.stickyCta} targetId="check" />
    </div>
  );
}
