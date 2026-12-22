"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { CSSProperties } from "react";
import { useState } from "react";
import { FactsLabel } from "@/components/FactsLabel";
import { UsagePicker } from "@/components/UsagePicker";
import { YearBars } from "@/components/YearBars";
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

const rise = (i: number) => ({ "--i": i }) as CSSProperties;
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Keeps ?area=dallas and ?lang=es on links into a plan page. */
function planHref(id: string, area: Area, lang: Lang) {
  const q = [area === "dallas" ? "area=dallas" : "", lang === "es" ? "lang=es" : ""].filter(Boolean).join("&");
  return `/plan/${id}${q ? `?${q}` : ""}`;
}

/**
 * Home: the first thing you see is a real plan's own label, with the one line that costs you money under a yellow marker.
 * Picking Dallas–Fort Worth in the form below switches the label, numbers and examples too, with no reload.
 */
export function HomeHero({ lang, heroes, initial = "houston" }: { lang: Lang; heroes: Record<Area, AreaHero>; initial?: Area }) {
  const [area, setAreaState] = useState<Area>(initial);
  // keep the choice in the URL (?area=dallas), so the Español/English switch and a shared link keep it too
  const setArea = (a: Area) => {
    setAreaState(a);
    const q = new URLSearchParams(window.location.search);
    if (a === "dallas") q.set("area", "dallas"); else q.delete("area");
    window.history.replaceState(null, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  };
  const w = words(lang, area);
  const h = heroes[area];
  const top = h.cards[0];
  const more = h.cards.slice(1);
  return (
    <>
      <section aria-labelledby="home-title" className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start">
        <div className="rise lg:col-start-2 lg:row-start-1" style={rise(0)}>
          <p className="text-xs font-semibold sm:text-sm">
            <a href="https://stem2connect-online-hackathon.devpost.com/project-gallery" className="underline decoration-2 underline-offset-4 hover:bg-marker-2">
              {w.award}
            </a>
          </p>
          <h1 id="home-title" className="display mt-3 text-[2.15rem] leading-[0.95] sm:mt-4 sm:text-6xl lg:text-[4.1rem]">{w.heroTitle}</h1>
          {/* who does what: the AI only reads; plain code does the money and checks the AI */}
          <p className="mt-4 max-w-xl bg-ok-2 px-3 py-2.5 text-sm leading-relaxed sm:text-base">
            {w.methodStrip}{" "}
            <Link href={`/how${lang === "es" ? "?lang=es" : ""}#not-verified-${area}`} className="font-semibold underline decoration-2 underline-offset-4 hover:bg-marker-2">
              {w.methodLink(notVerified(h.counts))}
            </Link>
          </p>
        </div>

        {h.label && (
          <div className="rise lg:col-start-1 lg:row-span-2 lg:row-start-1" style={rise(1)} key={area}>
            <FactsLabel
              label={h.label}
              noteTitle={w.theCatch}
              note={top?.why}
              caption={w.labelCaption}
            />
          </div>
        )}

        {top && (
          <div className="rise lg:col-start-2 lg:row-start-2" style={rise(2)}>
            <div aria-live="polite">
              <p className="font-semibold text-ink-2">{w.heroAt(h.kwh)}</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-2xl font-bold sm:text-3xl">
                <span>{w.advertised} <span className="num">{top.sticker.toFixed(1)}¢</span></span>
                <span aria-hidden="true">→</span>
                <span>{w.really} <span className="num text-loss">~{top.real.toFixed(1)}¢</span></span>
              </p>
              <p className="mt-1 text-lg"><b className="num text-loss">{money(top.over)}</b> {w.heroMore("").trim()}</p>
            </div>
            {h.label && h.label.months.length === 12 && (
              <div className="mt-6"><YearBars months={h.label.months} line={h.label.line ?? undefined}
                lineLabel={h.label.line ? w.creditNeeds(h.label.line) : undefined} lang={lang} /></div>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href="#picker"
                className="inline-flex min-h-12 items-center bg-marker px-5 py-3 text-lg font-extrabold text-ink shadow-[var(--shadow-label)] transition-[transform,box-shadow] duration-150 motion-reduce:transition-none hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 hover:shadow-[0_0_0_2px_var(--ink),8px_8px_0_0_var(--ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[0_0_0_2px_var(--ink),2px_2px_0_0_var(--ink)]">
                {w.stickyCta} ↓
              </a>
              <Link href={planHref(top.id, area, lang)} className="font-semibold underline decoration-2 underline-offset-4 hover:bg-marker-2">
                {w.seeFinePrint}
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="mt-16 grid gap-x-12 gap-y-8 lg:mt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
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
          {more.length > 0 && (
            <div className="mt-10 max-w-xl">
              <h2 className="display text-2xl">{w.moreTraps}</h2>
              <ul className="mt-3 border-t-[3px] border-ink">
                {more.map((c, i) => (
                  <li key={c.id} className={i ? "efl-rule" : ""}>
                    <Link href={planHref(c.id, area, lang)} className="group block py-3 hover:bg-marker-2 focus-visible:bg-marker-2">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="font-bold group-hover:underline">{c.planName} <span className="text-sm font-semibold text-ink-2">· {providerTitle(c.provider)}</span></span>
                        <span className="num text-sm whitespace-nowrap">{c.sticker.toFixed(1)}¢ → <span className="text-loss">{c.real.toFixed(1)}¢</span></span>
                      </span>
                      <span className="mt-0.5 block text-sm text-ink-2"><b className="text-loss">{c.trap}.</b> {c.why}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="lg:pt-1">
          <UsagePicker lang={lang} area={area} onArea={setArea} />
        </div>
      </section>
    </>
  );
}

/** Starts on the area in the URL (needs a Suspense boundary; HomeView gives it one with a Houston fallback). */
export function HomeHeroFromUrl(props: { lang: Lang; heroes: Record<Area, AreaHero> }) {
  const sp = useSearchParams();
  return <HomeHero {...props} initial={sp.get("area") === "dallas" ? "dallas" : "houston"} />;
}
