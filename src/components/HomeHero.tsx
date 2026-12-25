"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { FactsLabel } from "@/components/FactsLabel";
import { UsagePicker } from "@/components/UsagePicker";
import { YearBars } from "@/components/YearBars";
import type { AreaBox } from "@/components/home/actionData";
import { ACTION_WORDS } from "@/components/home/actionWords";
import { CheckBox } from "@/components/home/CheckBox";
import { HeroCard } from "@/components/home/HeroCard";
import { HomeMotion } from "@/components/motion/HomeMotion";
import { countParts, notVerified, type LabelCounts } from "@/lib/countWords";
import type { TrapCard } from "@/lib/hero";
import type { HeroLabel } from "@/lib/heroLabel";
import { type Lang, words } from "@/lib/i18n";
import { providerTitle } from "@/lib/names";
import type { Area } from "@/lib/plans/ptc";

/** One area's home-page numbers, computed on the server (src/components/HomeView.tsx). */
export type AreaHero = {
  counts: LabelCounts; city: string; withTrap: number; date: string; cards: TrapCard[];
  label: HeroLabel | null; kwh: number;
};

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Keeps ?area=dallas and ?lang=es on links into a plan page. */
function planHref(id: string, area: Area, lang: Lang) {
  const q = [area === "dallas" ? "area=dallas" : "", lang === "es" ? "lang=es" : ""].filter(Boolean).join("&");
  return `/plan/${id}${q ? `?${q}` : ""}`;
}

const noSubscribe = () => () => {};
const readUrlArea = (): Area | null => (new URLSearchParams(window.location.search).get("area") === "dallas" ? "dallas" : null);

type Props = { lang: Lang; heroes: Record<Area, AreaHero>; boxes: Record<Area, AreaBox>; initial?: Area };

/**
 * Home. First screen: the headline (the plan with the lowest advertised price vs the best plan, from the data) and ONE box that checks
 * your own plan. One scroll down: who does what (AI reads, code does the math), then a real label read in 3 steps,
 * the counts and more fine print, and the usage picker. The area choice is shared by all of it and kept in the URL.
 */
export function HomeHero({ lang, heroes, boxes, initial = "houston" }: Props) {
  // ?area=dallas is read in the browser after hydration (no Suspense copy of the page in the HTML; the page stays static)
  const urlArea = useSyncExternalStore(noSubscribe, readUrlArea, () => null);
  const [chosen, setAreaState] = useState<Area | null>(null);
  const area: Area = chosen ?? urlArea ?? initial;
  // keep the choice in the URL (?area=dallas), so the Español/English switch and a shared link keep it too
  const setArea = (a: Area) => {
    setAreaState(a);
    const q = new URLSearchParams(window.location.search);
    if (a === "dallas") q.set("area", "dallas"); else q.delete("area");
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  };
  const w = words(lang, area);
  const t = ACTION_WORDS[lang];
  const h = heroes[area];
  const head = boxes[area].headline;
  const top = h.cards[0];
  const more = h.cards.slice(1);

  return (
    <>
      {/* keyed by area: an area switch swaps the label panels, so the scroll scenes are rebuilt for the new ones */}
      <HomeMotion key={area} />
      {/* FIRST SCREEN: the headline and the one box */}
      <section aria-labelledby="home-title" className="hx-hero" data-hero>
        <span className="hx-glow" aria-hidden="true" data-glow />
        <span className="hx-glow-2" aria-hidden="true" />
        <h1 id="home-title" className="hx-head display">
          <span className="hx-line hx-line-1" data-intro="line"><span className="hx-num" data-count-text key={area}>{t.headNumber(head.gap)}</span></span>{" "}
          <span className="hx-line hx-line-2" data-intro="line">{t.headRest(head.city, head.tied)}</span>
        </h1>
        <div className="hx-hero-row">
          <div className="min-w-0">
            <p className="hx-sub" data-intro="sub">{t.headSub(head.kwh, head.city)}</p>
            <CheckBox boxes={boxes} area={area} onArea={setArea} lang={lang} />
          </div>
          {top && h.label && <HeroCard label={h.label} card={top} kwh={h.kwh} lang={lang} />}
        </div>
      </section>

      {/* (a) first thing in the scroll: who does what. The AI only reads; plain code does the money and checks the AI. */}
      <section className="hx-strip" data-sheet>
        <div className="hx-wrap">
          <p className="hx-strip-text serif" data-scrub>{w.methodStrip}</p>
          <p className="mt-6">
            <Link href={`/how${lang === "es" ? "?lang=es" : ""}#not-verified-${area}`} className="hx-strip-link text-lg font-bold underline decoration-2 underline-offset-4">
              {w.methodLink(notVerified(h.counts))}
            </Link>
          </p>
        </div>
      </section>

      {/* (b) one real label, read in three steps (pinned on wide screens) */}
      {top && h.label && (
        // GSAP's pin wraps the section in a spacer; this div is the node React adds and removes
        <div>
        <section className="hx-steps" data-steps aria-label={w.foundInFine}>
          <div className="hx-wrap hx-steps-grid">
            <ol className="hx-step-list">
              <li className="hx-step" data-step="0">
                <h2 className="display hx-step-title">{w.labelCaption}</h2>
                <p className="hx-step-body">{providerTitle(top.provider)} · {top.planName}</p>
                <div className="hx-panel-inline" key={`l-${area}`}><FactsLabel label={h.label} noteTitle={w.theCatch} note={top.why} caption={w.labelCaption} /></div>
              </li>
              <li className="hx-step" data-step="1">
                <h2 className="display hx-step-title">{w.heroAt(h.kwh)}</h2>
                {h.label.months.length === 12 && (
                  <div className="hx-panel-inline"><YearBars months={h.label.months} line={h.label.line ?? undefined}
                    lineLabel={h.label.line ? w.creditNeeds(h.label.line) : undefined} lang={lang} /></div>
                )}
              </li>
              <li className="hx-step" data-step="2">
                <h2 className="display hx-step-title">
                  {w.advertised} <span className="num">{top.sticker.toFixed(1)}¢</span>, {w.really} <span className="num text-loss">~{top.real.toFixed(1)}¢</span>
                </h2>
                <p className="hx-step-body"><b className="num text-loss">{money(top.over)}</b> {w.heroMore("").trim()}</p>
                <p className="hx-step-body" data-two-gaps>{t.twoGaps(top.over, head.gap, head.tied)}</p>
                <p className="mt-4">
                  <Link href={planHref(top.id, area, lang)} className="font-semibold underline decoration-2 underline-offset-4 hover:bg-marker-2">{w.seeFinePrint}</Link>
                </p>
              </li>
            </ol>
            {/* wide screens: the same three panels, stacked in one stage that swaps as you scroll */}
            <div className="hx-stage" aria-hidden="true">
              <div className="hx-panel" data-panel="0" key={`p0-${area}`}><FactsLabel label={h.label} noteTitle={w.theCatch} note={top.why} caption={w.labelCaption} swipe={false} /></div>
              <div className="hx-panel" data-panel="1">
                {h.label.months.length === 12 && <YearBars months={h.label.months} line={h.label.line ?? undefined}
                  lineLabel={h.label.line ? w.creditNeeds(h.label.line) : undefined} lang={lang} />}
              </div>
              <div className="hx-panel hx-panel-price" data-panel="2" key={`p2-${area}`}>
                <p className="hx-price-k">{w.advertised}</p>
                <p className="num hx-price-old"><span data-price-strike>{top.sticker.toFixed(1)}¢</span></p>
                <p className="hx-price-k mt-4">{w.really}</p>
                <p className="num hx-price-new" data-price-from={top.sticker} data-price-to={top.real}>{top.real.toFixed(1)}¢</p>
                <p className="hx-price-over"><b className="num">{money(top.over)}</b> {w.heroMore("").trim()}</p>
              </div>
            </div>
          </div>
        </section>
        </div>
      )}

      {/* (c) the real records: the counts and more fine print I caught */}
      <section className="hx-records" data-sheet>
        <div className="hx-wrap grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            <p className="serif max-w-xl text-lg leading-relaxed sm:text-xl">{w.heroBody}</p>
            <dl className="mt-6 max-w-xl border-y-[3px] border-ink">
              {[...countParts(h.counts, h.city, lang), [String(h.withTrap), w.statTrap] as [string, string]].map(([n, label], i) => (
                <div key={label} className={`flex items-baseline gap-4 py-2.5 ${i ? "efl-rule" : ""}`}>
                  <dt className="order-2 font-semibold">{label}</dt>
                  <dd className={`num order-1 w-16 shrink-0 text-right text-2xl font-medium ${i === 3 ? "text-loss" : ""}`}>{n}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-sm font-semibold">
              <a href="https://stem2connect-online-hackathon.devpost.com/project-gallery" className="underline decoration-2 underline-offset-4 hover:bg-marker-2">{w.award}</a>
            </p>
            <p className="mt-2 max-w-xl text-sm text-ink-2">{w.awardNote}</p>
          </div>
          {more.length > 0 && (
            <div>
              <h2 className="display text-3xl sm:text-4xl">{w.moreTraps}</h2>
              <ul className="hx-reel overflow-x-auto mt-5">
                {more.map((c) => (
                  <li key={c.id} className="hx-reel-item" data-reel>
                    <Link href={planHref(c.id, area, lang)} className="hx-tile group">
                      <span className="hx-tile-name block group-hover:underline">{c.planName}</span>
                      <span className="mt-1 block text-sm font-semibold text-ink-2">{providerTitle(c.provider)}</span>
                      <span className="num hx-tile-price block"><span className="text-ink-2 line-through decoration-loss decoration-[3px]">{c.sticker.toFixed(1)}¢</span> <span aria-hidden="true">→</span> <span className="text-loss">{c.real.toFixed(1)}¢</span></span>
                      <span className="mt-3 block text-[0.95rem] leading-snug"><b className="hx-tile-trap">{c.trap}.</b> {c.why}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* (d) closing: every plan at your usage */}
      <section className="hx-close" data-close>
        <div className="pointer-events-none absolute inset-0 overflow-x-clip" aria-hidden="true">
          <span className="hx-bgword display" data-bgword data-word="Wattch" />
        </div>
        <div className="hx-wrap relative grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
          <h2 className="display text-[2.4rem] leading-[0.95] sm:text-6xl">{w.heroTitle}</h2>
          <UsagePicker lang={lang} area={area} onArea={setArea} />
        </div>
      </section>
    </>
  );
}
