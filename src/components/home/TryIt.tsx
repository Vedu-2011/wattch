"use client";
import { useRef, useState } from "react";
import { FactsLabel } from "@/components/FactsLabel";
import type { AreaBox } from "@/components/home/actionData";
import { ACTION_WORDS } from "@/components/home/actionWords";
import { CHIPS, DEFAULT_CHIP, DEFAULT_MONTHS_LEFT, Result } from "@/components/home/CheckBox";
import type { HeroLabel } from "@/lib/heroLabel";
import { type Lang, words } from "@/lib/i18n";
import { providerTitle } from "@/lib/names";
import type { Area } from "@/lib/plans/ptc";

type Props = { box: AreaBox; label: HeroLabel | null; area: Area; lang: Lang };

/**
 * The first screen: the headline, one sentence, one button, and the real label of the plan the headline is about.
 * The button checks that plan at the headline's usage: the label makes room for the same result card the box below shows.
 */
export function TryIt({ box, label, area, lang }: Props) {
  const t = ACTION_WORDS[lang];
  const w = words(lang, area);
  const { headline: head } = box;
  const [tried, setTried] = useState(false);
  const [left, setLeft] = useState(DEFAULT_MONTHS_LEFT);
  const shown = useRef<HTMLDivElement>(null);
  const plan = box.plans.find((p) => p.id === head.pickId) ?? null;
  const at = plan?.at[DEFAULT_CHIP] ?? null;

  const tryIt = () => {
    setTried(true);
    // phones: the card opens under the button, so bring it up (taller than the screen: its top, where the answer is)
    requestAnimationFrame(() => {
      const el = shown.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.bottom <= window.innerHeight) return;
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: r.height > window.innerHeight ? "start" : "nearest" });
    });
  };

  return (
    <section aria-labelledby="home-title" className="hx-hero" data-hero>
      <div className="hx-say">
        <h1 id="home-title" className="display">
          <span className="hx-line-1"><span className="hx-num">{t.headNumber(head.gap)}</span></span>{" "}
          <span className="hx-line-2">{t.headRest(head.city, head.tied)}</span>
        </h1>
        <p className="hx-what">{t.what(head.city)}</p>
        <div className="hx-act">
          {plan && at && <button type="button" onClick={tryIt} className="hx-go bg-marker px-7 text-ink">{t.tryIt}</button>}
          <a href="#check" className="hx-own font-semibold underline decoration-2 underline-offset-4 hover:bg-marker-2">{t.ownPlan}</a>
        </div>
        {/* what the headline number compares, and at what usage */}
        <p className="hx-sub">{t.headSub(head.kwh, head.city)}</p>
      </div>

      <div ref={shown} aria-live="polite" className="hx-show">
        {tried && plan ? (
          <Result plan={plan} best={box.best[DEFAULT_CHIP]} kwh={CHIPS[DEFAULT_CHIP]} city={head.city} area={area} lang={lang}
            left={left} setLeft={setLeft} sample={t.sample(plan.planName, providerTitle(plan.provider))} />
        ) : label && plan && at ? (
          <>
            <FactsLabel label={label} />
            <p className="hx-answer display">
              {w.advertised} <span className="num">{plan.sticker.toFixed(1)}¢</span>, {w.really} <span className="num text-loss">{at.cents.toFixed(1)}¢</span>
            </p>
            <p className="hx-at">{w.heroAt(head.kwh)}</p>
          </>
        ) : null}
      </div>
    </section>
  );
}
