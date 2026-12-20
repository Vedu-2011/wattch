"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Kapi } from "@/components/Kapi";
import { TrapCarousel } from "@/components/TrapCarousel";
import { UsagePicker } from "@/components/UsagePicker";
import type { TrapCard } from "@/lib/hero";
import { type Lang, words } from "@/lib/i18n";
import type { Area } from "@/lib/plans/ptc";

/** One area's home-page numbers, computed on the server (src/components/HomeView.tsx). */
export type AreaHero = { total: number; read: number; verified: number; withTrap: number; date: string; cards: TrapCard[] };

/** Home hero: picking Dallas–Fort Worth in the form switches the badge, stats and trap examples too — no reload. */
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
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
      <div aria-live="polite">
        <p className="mb-3 text-sm font-semibold">
          <a href="https://stem2connect-online-hackathon.devpost.com/project-gallery" className="underline decoration-2 underline-offset-4 hover:text-ink-2">
            {w.award}
          </a>
        </p>
        <p className="inline-flex items-center gap-2 rounded-full bg-marker-2 px-3 py-1 text-sm font-semibold">
          <span className="h-2 w-2 rounded-full bg-ok" /> {w.badge(h.total, h.date)}
        </p>
        <h1 className="display mt-5 text-[2.6rem] font-extrabold leading-[0.95] sm:text-7xl">{w.heroTitle}</h1>
        <p className="mt-5 max-w-xl text-base text-ink-2 sm:text-lg">{w.heroBody}</p>
        <dl className="mt-6 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-3">
          <Stat n={h.read} label={w.statRead} />
          <Stat n={h.verified} label={w.statChecked} />
          <Stat n={h.withTrap} label={w.statTrap} hot />
        </dl>
        <TrapCarousel key={area} cards={h.cards} lang={lang} area={area} />
      </div>
      <div className="relative">
        <Kapi reading className="absolute -top-16 right-3 z-10 h-20 w-20 drop-shadow-md sm:-top-20 sm:h-24 sm:w-24" />
        <UsagePicker lang={lang} area={area} onArea={setArea} />
      </div>
    </div>
  );
}

/** Starts on the area in the URL (needs a Suspense boundary; HomeView gives it one with a Houston fallback). */
export function HomeHeroFromUrl(props: { lang: Lang; heroes: Record<Area, AreaHero> }) {
  const sp = useSearchParams();
  return <HomeHero {...props} initial={sp.get("area") === "dallas" ? "dallas" : "houston"} />;
}

function Stat({ n, label, hot = false }: { n: number; label: string; hot?: boolean }) {
  return (
    <div className={`rounded-2xl px-3 py-3 sm:px-4 ${hot ? "bg-ink text-paper" : "bg-paper shadow-[var(--shadow-rule)]"}`}>
      <dt className="sr-only">{label}</dt>
      <dd className={`num text-2xl font-semibold sm:text-3xl leading-none ${hot ? "text-marker" : ""}`}>{n}</dd>
      <dd className={`mt-1 text-xs font-medium ${hot ? "text-paper/70" : "text-ink-2"}`}>{label}</dd>
    </div>
  );
}
