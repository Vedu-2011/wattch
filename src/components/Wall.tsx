"use client";
import { texasTime } from "@/lib/when";
import { priceDrift } from "@/lib/priceDrift";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Kapi } from "@/components/Kapi";
import { CurrentPlan } from "@/components/CurrentPlan";
import { JudgeQr } from "@/components/JudgeQr";
import { MyMonths } from "@/components/MyMonths";
import { MeterImport } from "@/components/MeterImport";
import { type MeterProfile, profileToParam } from "@/lib/meter";
import { average, monthsToParam } from "@/lib/months";
import { FILTER_KEYS, NO_FILTERS, type WallFilters, anyFilter, billQs, filterOpts as toOpts } from "@/lib/params";
import { gapBasis } from "@/lib/modeledWords";
import { CountUp } from "@/components/CountUp";
import { type Lang, TRAP_LABELS, type Words, words } from "@/lib/i18n";
import { AREAS, type Area } from "@/lib/plans/ptc";
import { ShareButton } from "@/components/ShareButton";
import { SwitchButton } from "@/components/SwitchKit";
import { SWITCH_WORDS } from "@/lib/switchWords";
import { YearBars } from "@/components/YearBars";
import { type ClientPlan, type Ranked, lockedCompare, lowestAdvertised, passesFilters, rank, traps, whyLine, yearFor } from "@/lib/rank";
import { providerTitle as title } from "@/lib/names";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const cents = (n: number) => `${n.toFixed(1)}¢`;

/**
 * The answer shows first; the wall replays the real reads underneath it: faster reads finish first. Pace is by order
 * (not raw time), so one very slow label doesn't leave the wall sitting still.
 * Timing budget (all motion done by 1.5 s): the last tile starts its flip at LAST_TILE_MS, the flip takes 600 ms and
 * the ✓ stamp lands 800 ms after its tile (globals.css .flip-inner / .stamp), so 700 + 800 = 1500 ms.
 */
const SEEN_KEY = "wattch-wall-seen";
export const LAST_TILE_MS = 700;
export const GAP_COUNT_MS = 600;

/** When each tile flips, in ms after the page shows: fastest real read first, the last one at lastMs. */
export function revealOrder(plans: Pick<ClientPlan, "id" | "readMs">[], lastMs = LAST_TILE_MS) {
  const sorted = [...plans].sort((a, b) => (a.readMs || 0) - (b.readMs || 0));
  const n = Math.max(sorted.length - 1, 1);
  return sorted.map((p, i) => ({ id: p.id, at: (i / n) ** 1.15 * lastMs }));
}

function useReveal(plans: ClientPlan[], seenKey: string, totalMs = LAST_TILE_MS) {
  const order = useMemo(() => revealOrder(plans, totalMs), [plans, totalMs]);
  const [now, setNow] = useState(0);
  const [skip, setSkip] = useState(false);
  // The replay plays once per browser tab. Coming back (back button, Español, a slider change) shows the
  // full wall at once. A new tab, the other city, or ?replay=1 plays it again. The answer never waits for it.
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get("replay") === "1") return;
      if (window.sessionStorage.getItem(seenKey) === "1") setSkip(true); // eslint-disable-line react-hooks/set-state-in-effect -- reads browser-only storage after hydration
    } catch { /* storage blocked: just play it */ }
  }, [seenKey]);
  useEffect(() => {
    if (skip) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    if (reduce) { raf = requestAnimationFrame(() => setNow(Infinity)); return () => cancelAnimationFrame(raf); }
    const t0 = performance.now();
    const tick = () => { const n = performance.now() - t0; setNow(n); if (n < totalMs + 200) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [skip, totalMs]);
  const readIds = new Set(order.filter((o) => skip || o.at <= now).map((o) => o.id));
  const done = skip || now >= totalMs;
  useEffect(() => {
    if (!done) return;
    try { window.sessionStorage.setItem(seenKey, "1"); } catch { /* storage blocked: fine */ }
  }, [done, seenKey]);
  return { readIds, done };
}


export function Wall({ plans, signup = {}, kwh: initialKwh, builtAt, seasons: initialSeasons, months: initialMonths = null, meter: initialMeter = null, filters: initialFilters = NO_FILTERS, withConditional: initialConditional = true, lang = "en", area = "houston", kwhNote = null }: { plans: ClientPlan[]; signup?: Record<string, { signup: string; efl: string }>; kwh: number; kwhNote?: "low" | "high" | "bad" | null; builtAt: string; seasons: boolean; months?: number[] | null; meter?: MeterProfile | null; filters?: WallFilters; withConditional?: boolean; lang?: Lang; area?: Area }) {
  const w = words(lang, area);
  const { readIds, done } = useReveal(plans, `${SEEN_KEY}-${area}`);
  const [kwh, setKwh] = useState(initialKwh);
  const [seasons, setSeasons] = useState(initialSeasons);
  // your own 12 months, when you've typed them in; otherwise an average spread by Houston seasons
  const [mine, setMine] = useState<number[] | null>(initialMonths);
  // the real meter file, when one is loaded; typing months or moving the slider drops it, because they no longer match it
  const [meter, setMeter] = useState<MeterProfile | null>(initialMeter);
  const [withConditional, setWithConditional] = useState(initialConditional);
  const [f, setF] = useState<WallFilters>(initialFilters);
  // carried into every plan / compare link so those pages price bills the same way as this ranking (and keep the filters)
  const qs = billQs({ kwh, seasons, months: mine, meter, withConditional, area, filters: f, lang });
  const filterOpts = useMemo(() => toOpts(f), [f]);
  const filtered = anyFilter(f);
  // keep the address bar shareable: usage, your months, and every filter
  useEffect(() => {
    const u = new URL(window.location.href);
    u.searchParams.set("kwh", String(kwh));
    if (mine) u.searchParams.set("m", monthsToParam(mine)); else u.searchParams.delete("m");
    const t = profileToParam(meter);
    if (mine && t) u.searchParams.set("t", t); else u.searchParams.delete("t");
    if (seasons) u.searchParams.delete("flat"); else u.searchParams.set("flat", "1");
    if (withConditional) u.searchParams.delete("noauto"); else u.searchParams.set("noauto", "1");
    for (const key of Object.keys(FILTER_KEYS) as (keyof WallFilters)[]) {
      if (f[key]) u.searchParams.set(FILTER_KEYS[key], "1"); else u.searchParams.delete(FILTER_KEYS[key]);
    }
    window.history.replaceState(null, "", u);
  }, [kwh, mine, meter, seasons, f, withConditional]);
  const verifiedRead = plans.filter((p) => readIds.has(p.id) && p.status === "verified").length;
  const ranked = useMemo(() => rank(plans, kwh, { includeConditional: withConditional, seasons, months: mine, meter, area, ...filterOpts }), [plans, kwh, withConditional, seasons, mine, meter, filterOpts, area]);
  // with the 12-month filter on, compare against the lowest advertised price among those same plans
  const { pick, tied } = useMemo(() => lowestAdvertised(plans.filter((p) => p.pricing && passesFilters(p, filterOpts)), ranked[0]?.plan.id), [plans, filterOpts, ranked]);
  // your #1 is a short plan? then the same comparison among only 12+ month plans, so the gap isn't oversold
  const short = useMemo(() => lockedCompare(plans, kwh, { includeConditional: withConditional, seasons, months: mine, meter, area, ...filterOpts }), [plans, kwh, withConditional, seasons, mine, meter, filterOpts, area]);
  const notRanked = plans.filter((p) => p.status === "verified" && !p.prepaid && p.rateType.toLowerCase() === "variable").length;
  const when = texasTime(builtAt, lang);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-5">
      <div className="flex items-end gap-3">
        <Kapi pose={done ? "celebrating" : "reading"} className="h-14 w-14 shrink-0" />
        <div>
          <h1 className="display text-3xl font-extrabold sm:text-4xl">{done ? w.wallDone : w.wallReading}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">{w.wallIntro(when)}</p>
          {kwhNote && <p role="status" className="mt-2 max-w-2xl rounded-2xl bg-marker-2 px-3 py-2 text-sm font-medium">{w.kwhNote(kwhNote, initialKwh)}</p>}
        </div>
      </div>

      {/* the answer first, straight away: the numbers are ready on the server, so nobody waits for the wall to replay */}
      <section id="answer" tabIndex={-1} className="pop mt-5 scroll-mt-4 outline-none">
        {ranked.length > 0 ? (
          <Reveal kwh={kwh} seasons={seasons} ranked={ranked} pick={pick} tied={tied} locked={filtered} short={short} onLock={() => { setF({ ...f, locked: true }); requestAnimationFrame(() => document.getElementById("answer")?.focus()); }} mine={!!mine} qs={qs} lang={lang} area={area} signup={signup[ranked[0].plan.id]?.signup} efl={signup[ranked[0].plan.id]?.efl} />
        ) : (
          <div className="flex items-center gap-4 rounded-3xl bg-loss-2 p-5 shadow-[var(--shadow-rule)]">
            <Kapi pose="thinking" className="h-16 w-16 shrink-0" />
            <div>
              <h2 className="text-lg font-bold">{w.noneTitle}</h2>
              <p className="mt-1 text-ink-2">{w.noneBody}</p>
            </div>
          </div>
        )}
      </section>

      {/* the wall of every plan read, filling in under the answer */}
      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="max-w-2xl text-xs text-ink-2">{priceDrift(lang, area)}</p>
          <div className="flex items-center gap-2 sm:gap-3">
            <Counter label={w.counterRead} value={readIds.size} of={plans.length} />
            <Counter label={w.counterChecked} value={verifiedRead} tone="good" />
          </div>
        </div>

        <Walker progress={readIds.size / Math.max(plans.length, 1)} done={done} label={w.progressName} valueText={w.progressOf(readIds.size, plans.length)} />

        <div className="mt-4 grid grid-cols-10 gap-1 sm:grid-cols-8 sm:gap-2 lg:grid-cols-12">
          {plans.map((p) => <Tile key={p.id} p={p} read={readIds.has(p.id)} w={w} />)}
        </div>
      </section>

      <section className="mt-8 space-y-6">
          <div className="rounded-3xl bg-paper p-5 shadow-[var(--shadow-rule)]">
            <label htmlFor="slide" className="block text-base font-semibold">
              {w.youAverage(kwh, !!mine)}
            </label>
            <input id="slide" type="range" min={200} max={3000} step={10} value={kwh} aria-valuetext={`${kwh.toLocaleString("en-US")} kWh ${lang === "es" ? "al mes" : "a month"}`} onChange={(e) => { setMine(null); setMeter(null); setKwh(Number(e.target.value)); }} className="mt-3 h-7 w-full" />
            <div className="mt-3 flex flex-wrap gap-2">
              {!mine && <Toggle on={seasons} set={setSeasons} label={w.tSeasons} hint={w.tSeasonsHint} />}
              <Toggle on={f.locked} set={(v) => setF({ ...f, locked: v })} label={w.tLocked} />
              <Toggle on={f.noCliffs} set={(v) => setF({ ...f, noCliffs: v })} label={w.tNoCliffs} />
              <Toggle on={f.green} set={(v) => setF({ ...f, green: v })} label={w.tGreen} />
              <Toggle on={f.rated} set={(v) => setF({ ...f, rated: v })} label={w.tRated} hint={w.tRatedHint} />
              <Toggle on={withConditional} set={setWithConditional} label={w.tAutopay} />
            </div>
            <div id="meter" className="mt-3 flex scroll-mt-4 flex-wrap items-center gap-2">
              <MyMonths start={mine ?? yearFor(kwh, seasons, area)} active={!!mine}
                onUse={(m) => { setMeter(null); setMine(m); setKwh(Math.max(200, Math.min(3000, average(m)))); }} onClear={() => { setMeter(null); setMine(null); }} lang={lang} />
              <MeterImport meter={meter} lang={lang}
                onUse={(p) => { setMeter(p); setMine(p.months); setKwh(Math.max(200, Math.min(3000, average(p.months)))); }} />
            </div>
            <ol className="mt-4 space-y-2">
              {ranked.slice(0, 8).map((r, i) => (
                <li key={r.plan.id}>
                  <Link href={`/plan/${r.plan.id}?${qs}`} className="flex items-center gap-3 rounded-2xl bg-tint px-3 py-3 transition hover:bg-marker-2 sm:px-4">
                    <span className="num w-5 text-right text-ink-2">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{r.plan.planName}</span>
                      <span className="block truncate text-sm text-ink-2">{title(r.plan.provider)}</span>
                      {/* own wrapping line, so the trap chips are never cut off on a small phone */}
                      {(r.plan.pricing!.termMonths <= 3 || traps(r.plan.pricing!).length > 0) && (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {r.plan.pricing!.termMonths <= 3 && <Chip tone="sky">{w.monthPrice(r.plan.pricing!.termMonths)}</Chip>}
                          {traps(r.plan.pricing!).slice(0, 2).map((t) => <Chip key={t.key} tone={t.tone}>{TRAP_LABELS[lang][t.key] ?? t.label}</Chip>)}
                        </span>
                      )}
                    </span>
                    <span className="text-right">
                      <span className="num block text-lg font-semibold">{money(r.annual)}<span className="text-sm text-ink-2">{w.perYear}</span></span>
                      <span className="num block text-xs text-ink-2">{cents(r.avgCents)}/kWh</span>
                    </span>
                  </Link>
                  {i > 0 && (
                    <Link href={`/compare?a=${ranked[0].plan.id}&b=${r.plan.id}&${qs}`} className="ml-11 mt-0.5 inline-block rounded-sm px-2 py-1 text-xs font-semibold text-ink-2 hover:bg-tint hover:text-ink">
                      {w.compareWith1}<span className="sr-only">: {r.plan.planName}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-ink-2">{w.rankNote(notRanked)}</p>
          </div>

          {ranked.length > 0 && <CurrentPlan plans={plans} best={ranked[0]} includeConditional={withConditional} kwh={kwh} seasons={seasons} qs={qs} mine={!!mine} meter={meter} city={AREAS[area].city} lang={lang} />}

          <JudgeQr />
      </section>
    </div>
  );
}

function Toggle({ on, set, label, hint }: { on: boolean; set: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)}
      className={`flex items-center gap-2 rounded-sm px-3 py-2 text-sm font-medium transition ${on ? "bg-ink text-paper" : "bg-tint text-ink"}`}>
      <span className={`relative h-4 w-7 rounded-sm ${on ? "bg-marker" : "bg-ink/20"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-sm bg-paper transition-all ${on ? "left-3.5" : "left-0.5"}`} />
      </span>
      {label}{hint && <span className={`hidden sm:inline ${on ? "text-paper/60" : "text-ink-2"}`}>· {hint}</span>}
    </button>
  );
}

function Counter({ label, value, of, tone }: { label: string; value: number; of?: number; tone?: "good" }) {
  return (
    <div className={`rounded-2xl px-3 py-1.5 text-right ${tone === "good" ? "bg-ok-2" : "bg-paper shadow-[var(--shadow-rule)]"}`}>
      <span className="num text-xl font-semibold">{value}{of ? <span className="text-ink-2">/{of}</span> : null}</span>
      <span className="ml-1 text-xs text-ink-2">{label}</span>
    </div>
  );
}

/** Kapi walks along a track as the plans get read, then sits at the end. */
function Walker({ progress, done, label, valueText }: { progress: number; done: boolean; label: string; valueText: string }) {
  const pct = Math.min(1, progress) * 100;
  return (
    <div className="relative mt-5 h-12" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-valuetext={valueText}>
      <div className="absolute inset-x-0 bottom-1 h-2 overflow-hidden rounded-sm bg-tint">
        <div className="h-full rounded-sm bg-marker transition-[width] duration-150 ease-linear" style={{ width: `${pct}%` }} />
      </div>
      <div className="absolute bottom-2 transition-[left] duration-150 ease-linear" style={{ left: `calc(${pct}% - ${pct / 100} * 2.5rem)` }}>
        <Kapi reading className={`h-10 w-10 ${done ? "" : "walk"}`} />
      </div>
    </div>
  );
}

function Tile({ p, read, w }: { p: ClientPlan; read: boolean; w: Words }) {
  const ok = p.status === "verified";
  // read and checked, but no longer on Power to Choose: shown like the other unranked tiles at every size
  const gone = ok && p.listed === false;
  const back = gone ? "bg-tint" : ok ? "bg-ok-2" : p.status === "mismatch" ? "bg-marker-2" : "bg-tint";
  return (
    <div className={`flip ${read ? "is-read" : ""} h-8 sm:h-20`} title={`${p.provider} — ${p.planName}${p.listed === false ? ` (${w.tileGone})` : ""}`}>
      <div className="flip-inner h-full">
        <div className="flip-face relative flex h-full items-center justify-center overflow-hidden rounded-md bg-paper shadow-[var(--shadow-rule)] sm:block sm:rounded-xl sm:p-2">
          <div className="scanline pointer-events-none absolute inset-x-0 h-1/2 bg-gradient-to-b from-transparent via-marker-2 to-transparent opacity-70" />
          <Kapi reading className="relative h-5 w-5 sm:h-6 sm:w-6" />
          <p className="relative mt-1 hidden text-[0.6875rem] leading-tight text-ink-2 [overflow-wrap:anywhere] sm:line-clamp-2">{title(p.provider)}</p>
        </div>
        <div className={`flip-face flip-back flex h-full items-center justify-center rounded-md shadow-[var(--shadow-rule)] sm:block sm:rounded-xl sm:p-2 sm:pr-7 ${back}`}>
          <span aria-hidden className={`text-sm font-bold sm:hidden ${ok && !gone ? "text-ok" : "text-ink-2"}`}>{gone ? "–" : ok ? "✓" : p.status === "mismatch" ? "?" : "–"}</span>
          {ok && !gone && read && <span aria-hidden className="stamp absolute right-1.5 top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-ok text-[0.6875rem] font-bold text-paper sm:flex">✓</span>}
          <p className="hidden text-[0.6875rem] font-semibold leading-tight [overflow-wrap:anywhere] sm:line-clamp-2">{p.planName}</p>
          {gone ? (
            // read and checked, but no longer on Power to Choose (data/delisted.json): not ranked, so no price here
            <p className="mt-1 hidden text-[0.6875rem] leading-tight text-ink-2 sm:block">{w.tileGone}</p>
          ) : ok && p.pricing ? (
            <p className="num mt-1 hidden text-[0.6875rem] leading-tight sm:block">
              {p.pricing.touPeriods.length ? w.tileTou : `${p.pricing.energyTiers[p.pricing.energyTiers.length - 1].cents.toFixed(1)}¢/kWh`}
              {p.pricing.credits.some((c) => !c.conditional && c.minKwh > 0) ? <span className="text-loss"> · {w.tileCliff}</span> : <span className="text-ok"> · ✓</span>}
            </p>
          ) : (
            <p className="mt-1 hidden text-[0.6875rem] leading-tight text-ink-2 sm:block">{p.status === "mismatch" ? w.tileMismatch : w.tileUnread}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  const c = tone === "over" ? "bg-loss-2 text-loss" : tone === "sky" ? "bg-tint text-ink" : "bg-marker-2 text-ink";
  return <span className={`inline-block rounded-sm px-2 py-0.5 text-[0.6875rem] font-semibold ${c}`}>{children}</span>;
}

function creditLine(r: Ranked): number | undefined {
  const c = r.plan.pricing!.credits.filter((x) => !x.conditional && x.minKwh > 0).sort((a, b) => b.dollars - a.dollars)[0];
  return c?.minKwh;
}

/** The 3-month honesty line, right under the gap: your #1's price only lasts its term, and the 12+ month-only gap. */
export function ShortTermNote({ short, save, onLock, w }: { short: NonNullable<ReturnType<typeof lockedCompare>>; save: number; onLock?: () => void; w: Words }) {
  return (
    <p role="note" data-testid="short-term" className="mt-3 max-w-3xl rounded-2xl bg-tint/10 px-4 py-3 text-base leading-snug text-paper">
      {w.shortTerm(short.term, money(save), short.gap >= 1 ? money(short.gap) : null, short.tied)}{" "}
      {onLock && <button type="button" onClick={onLock} className="font-semibold text-marker underline underline-offset-4">{w.showLocked}</button>}
    </p>
  );
}

function Reveal({ kwh, seasons, ranked, pick, tied, locked, short, onLock, mine, qs, lang, area, signup, efl }: { kwh: number; seasons: boolean; ranked: Ranked[]; pick: ClientPlan | null; tied: boolean; locked: boolean; short: ReturnType<typeof lockedCompare>; onLock: () => void; mine: boolean; qs: string; lang: Lang; area: Area; signup?: string; efl?: string }) {
  const w = words(lang, area);
  const best = ranked[0];
  const pickRow = pick ? ranked.find((r) => r.plan.id === pick.id) : undefined;
  const pickRank = pickRow ? ranked.indexOf(pickRow) + 1 : 0;
  const gap = pickRow ? pickRow.annual - best.annual : 0;
  const why = pickRow ? whyLine(pickRow.plan.pricing!, pickRow.months, lang) : null;
  const line = pickRow ? creditLine(pickRow) : undefined;
  // the plan whose real yearly price is furthest above what its 1,000 kWh sticker price suggests
  const used = best.months.reduce((s, m) => s + m, 0);
  const surprise = [...ranked].map((r) => ({ r, over: r.annual - (r.plan.ptc.k1000 / 100) * used })).sort((a, b) => b.over - a.over)[0];
  const shareText = pickRow && gap >= 1 ? w.shareGap(money(gap), gapBasis(lang, kwh, seasons, mine), tied, locked) : w.shareBest;
  const surpriseWhy = surprise ? whyLine(surprise.r.plan.pricing!, surprise.r.months, lang) : null;
  const sb = surprise ? w.surpriseBody(cents(surprise.r.plan.ptc.k1000), cents(surprise.r.avgCents), money(surprise.over)) : null;

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-[2rem] bg-ink p-5 text-paper shadow-[var(--shadow-label)] sm:p-8">
        <Kapi pose={pickRow && gap >= 1 ? "surprised" : "celebrating"} className="absolute right-4 top-4 h-14 w-14 sm:right-6 sm:top-6 sm:h-24 sm:w-24" />
        <p className="pr-16 text-sm font-semibold text-marker sm:pr-28">
          {w.atUsage(kwh, seasons, mine)}
        </p>
        {pickRow && gap >= 1 ? (
          <>
            <p className="display mt-3 text-[4.5rem] font-extrabold leading-[0.85] text-marker sm:text-[7rem] lg:text-[8.5rem]">
              <span className="num tracking-tight"><GapNumber value={gap} /></span>
            </p>
            <h2 className="display mt-3 text-2xl font-extrabold leading-tight sm:text-4xl">
              {w.moreAYear(locked, tied)}
            </h2>
            {short && <ShortTermNote short={short} save={gap} onLock={onLock} w={w} />}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <PlanCard tone="bad" eyebrow={w.stateFirst(pickRank, tied)} r={pickRow} sticker={pickRow.plan.ptc.k1000} w={w} />
              <PlanCard tone="good" eyebrow={w.yourFirst} r={best} sticker={best.plan.ptc.k1000} w={w} />
            </div>
            {why && (
              <div className="mt-6 rounded-3xl bg-tint/10 p-4 sm:p-5">
                <p className="text-lg font-semibold leading-snug sm:text-xl"><span className="text-marker">{w.why}</span> {why}</p>
                {(seasons || mine) && <div className="mt-4"><YearBars months={pickRow.months} line={line} lineLabel={line ? w.creditNeeds(line) : undefined} dark lang={lang} /></div>}
              </div>
            )}
          </>
        ) : (
          <>
            <h2 className="display mt-3 text-4xl font-extrabold leading-tight sm:text-6xl">{w.bestTitle}<span className="text-marker">{best.plan.planName}</span></h2>
            <p className="mt-3 text-lg text-paper/80">{w.bestBody(title(best.plan.provider), money(best.annual), tied, locked, !pickRow || pickRow.plan.id === best.plan.id)}</p>
          </>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          {signup && <SwitchButton plan={{ id: best.plan.id, provider: title(best.plan.provider), planName: best.plan.planName }} pricing={best.plan.pricing!} signup={signup} eflUrl={efl} qs={qs} lang={lang} className="rounded-sm bg-marker px-5 py-2.5 font-bold text-ink" />}
          <Link href={`/plan/${best.plan.id}?${qs}`} className={`rounded-sm px-5 py-2.5 font-bold ${signup ? "bg-tint/15" : "bg-marker text-ink"}`}>{w.seeMath}</Link>
          {pickRow && gap >= 1 && <Link href={`/plan/${pickRow.plan.id}?${qs}`} className="rounded-sm bg-tint/15 px-5 py-2.5 font-bold">{w.openFirst(`${title(pickRow.plan.provider)} ${pickRow.plan.planName}`)}</Link>}
          {pickRow && gap >= 1 && <Link href={`/compare?a=${best.plan.id}&b=${pickRow.plan.id}&${qs}`} className="rounded-sm bg-tint/15 px-5 py-2.5 font-bold">{w.sideBySide}</Link>}
          <ShareButton text={shareText} lang={lang} area={area} />
        </div>
        {signup && <p className="mt-3 max-w-2xl text-sm text-paper/80">{SWITCH_WORDS[lang].buttonNote(title(best.plan.provider))}</p>}
      </div>

      {surprise && sb && surprise.over >= 25 && surprise.r.plan.id !== pickRow?.plan.id && (
        <div className="rounded-3xl bg-loss-2 p-5 shadow-[var(--shadow-rule)] sm:p-6">
          <p className="text-sm font-semibold text-loss">{w.surpriseEyebrow}</p>
          <h3 className="display mt-2 text-2xl font-extrabold leading-tight">{surprise.r.plan.planName} <span className="text-base font-semibold text-ink-2">· {title(surprise.r.plan.provider)}</span></h3>
          <p className="mt-2">
            {sb[0]}<b className="num">{sb[1]}</b>{sb[2]}<b className="num text-loss">{sb[3]}</b>{sb[4]}<b className="num">{sb[5]}</b>{sb[6]}
          </p>
          {surpriseWhy && <p className="mt-2 font-medium">{surpriseWhy}</p>}
          <Link href={`/plan/${surprise.r.plan.id}?${qs}`} className="mt-4 inline-block rounded-sm bg-ink px-4 py-2 font-bold text-paper">{w.showWhy}</Link>
        </div>
      )}
    </div>
  );
}

function PlanCard({ tone, eyebrow, r, sticker, w }: { tone: "good" | "bad"; eyebrow: string; r: Ranked; sticker: number; w: Words }) {
  return (
    <div className={`rounded-3xl p-4 sm:p-5 ${tone === "good" ? "bg-ok-2 text-ink" : "bg-tint/10"}`}>
      <p className={`text-sm font-bold ${tone === "good" ? "text-ok" : "text-marker"}`}>{eyebrow}</p>
      <p className="mt-1 text-lg font-bold leading-tight">{r.plan.planName}</p>
      <p className={`text-sm ${tone === "good" ? "text-ink-2" : "text-paper/70"}`}>{title(r.plan.provider)}</p>
      <div className="num mt-3 flex items-end justify-between gap-2">
        <span className="text-3xl font-semibold">{money(r.annual)}<span className="text-sm opacity-70">{w.perYear}</span></span>
        <span className="text-right text-sm leading-tight opacity-80 lg:text-base">{w.sticker} {cents(sticker)}<br />{w.real} {cents(r.avgCents)}</span>
      </div>
    </div>
  );
}

/**
 * The big gap number. The first paint already shows the real number (it comes from the server), so nobody sees "$0"
 * while the page loads. Once the number changes (slider, toggles, your months) it counts to the new value.
 */
function GapNumber({ value }: { value: number }) {
  const [initial] = useState(value);
  const [moved, setMoved] = useState(false);
  if (!moved && value !== initial) setMoved(true);
  return moved ? <CountUp value={value} format={money} ms={GAP_COUNT_MS} /> : <>{money(value)}</>;
}
