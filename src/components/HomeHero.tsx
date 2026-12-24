"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { FactsLabel } from "@/components/FactsLabel";
import { UsagePicker } from "@/components/UsagePicker";
import { YearBars } from "@/components/YearBars";
import type { AreaBox } from "@/components/home/actionData";
import { ACTION_WORDS } from "@/components/home/actionWords";
import { CheckBox } from "@/components/home/CheckBox";
import { TryIt } from "@/components/home/TryIt";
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
  /** the label of the plan the headline is about; the first screen shows it and "Try it" checks it */
  sample: HeroLabel | null;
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
 * Home. First screen: the headline (the plan with the lowest advertised price vs the best plan, from the data), one sentence, one
 * button that checks that same plan, and its real label. One scroll down: the box for your own plan, who does what
 * (AI reads, code does the math), one label read in 3 steps, the counts and more fine print, and the usage picker.
 * The area choice is shared by all of it and kept in the URL.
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
      {/* FIRST SCREEN. Keyed by area: the other city starts with its own plan and its own label. #try stays outside the key: StickyCta watches it */}
      <div id="try"><TryIt key={area} box={boxes[area]} label={h.sample} area={area} lang={lang} /></div>

      {/* your own plan */}
      <section className="hx-check" aria-labelledby="check-title">
        <div className="hx-wrap">
          <h2 id="check-title" className="display hx-title">{t.boxTitle}</h2>
          <CheckBox boxes={boxes} area={area} onArea={setArea} lang={lang} />
        </div>
      </section>

      {/* who does what. The AI only reads; plain code does the money and checks the AI. */}
      <section className="hx-strip">
        <div className="hx-wrap">
          <p className="hx-strip-text serif">{w.methodStrip}</p>
          <p className="mt-5">
            <Link href={`/how${lang === "es" ? "?lang=es" : ""}#not-verified-${area}`} className="hx-strip-link text-lg font-bold underline decoration-2 underline-offset-4">
              {w.methodLink(notVerified(h.counts))}
            </Link>
          </p>
        </div>
      </section>

      {/* one real label, read in three steps: the label on the left, what it does to a year on the right */}
      {top && h.label && (
        <section className="hx-steps" aria-label={w.foundInFine}>
          <ol className="hx-wrap hx-step-list">
            <li className="hx-step hx-step-label">
              <h2 className="display hx-title">{w.labelCaption}</h2>
              <p className="hx-step-body">{providerTitle(top.provider)} · {top.planName}</p>
              <div className="mt-5" key={`l-${area}`}><FactsLabel label={h.label} noteTitle={w.theCatch} note={top.why} swipe={false} /></div>
            </li>
            <li className="hx-step">
              <h2 className="display hx-title">{w.heroAt(h.kwh)}</h2>
              {h.label.months.length === 12 && (
                <div className="mt-6"><YearBars months={h.label.months} line={h.label.line ?? undefined}
                  lineLabel={h.label.line ? w.creditNeeds(h.label.line) : undefined} lang={lang} /></div>
              )}
            </li>
            <li className="hx-step">
              <h2 className="display hx-title">
                {w.advertised} <span className="num">{top.sticker.toFixed(1)}¢</span>, {w.really} <span className="num text-loss">~{top.real.toFixed(1)}¢</span>
              </h2>
              <p className="hx-step-body"><b className="num text-loss">{money(top.over)}</b> {w.heroMore("").trim()}</p>
              <p className="hx-step-body" data-two-gaps>{t.twoGaps(top.over, head.gap, head.tied)}</p>
              <p className="mt-4">
                <Link href={planHref(top.id, area, lang)} className="font-semibold underline decoration-2 underline-offset-4 hover:bg-marker-2">{w.seeFinePrint}</Link>
              </p>
            </li>
          </ol>
        </section>
      )}

      {/* the real records: the counts and more fine print I caught */}
      <section className="hx-records">
        <div className="hx-wrap grid grid-cols-1 gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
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
          </div>
          {more.length > 0 && (
            <div>
              <h2 className="display hx-title">{w.moreTraps}</h2>
              {/* printed like a label's price list: a thick rule between lines, name on the left, prices on the right */}
              <ul className="mt-5 border-t-[10px] border-ink">
                {more.map((c, i) => (
                  <li key={c.id} className={i ? "efl-rule" : ""}>
                    <Link href={planHref(c.id, area, lang)} className="group block py-4">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span className="min-w-0"><b className="text-lg leading-tight group-hover:underline">{c.planName}</b> <span className="text-sm font-semibold text-ink-2">{providerTitle(c.provider)}</span></span>
                        <span className="num whitespace-nowrap text-xl"><span className="text-ink-2 line-through decoration-loss decoration-2">{c.sticker.toFixed(1)}¢</span> <span aria-hidden="true">→</span> <b className="font-medium text-loss">{c.real.toFixed(1)}¢</b></span>
                      </span>
                      <span className="mt-1.5 block leading-snug"><b className="hx-trap">{c.trap}.</b> {c.why}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* closing: every plan at your usage */}
      <section className="hx-close">
        <div className="hx-wrap grid gap-x-14 gap-y-8 lg:grid-cols-2 lg:items-center">
          <h2 className="display text-[2.4rem] leading-[0.98] sm:text-6xl">{w.heroTitle}</h2>
          <UsagePicker lang={lang} area={area} onArea={setArea} />
        </div>
      </section>
    </>
  );
}
