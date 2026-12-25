"use client";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { SwitchButton } from "@/components/SwitchKit";
import type { AreaBox, BoxBest, BoxPlan, BoxShort } from "@/components/home/actionData";
import { ACTION_WORDS } from "@/components/home/actionWords";
import { type Lang, TRAP_LABELS, words } from "@/lib/i18n";
import { providerTitle } from "@/lib/names";
import { FILTER_KEYS } from "@/lib/params";
import type { PlanPricing } from "@/lib/plans/schema";
import type { Area } from "@/lib/plans/ptc";
import { searchPlans } from "@/lib/search";
import { switchMath } from "@/lib/switching";

/** The chips, in the order of BOX_KWH (actionData.ts). 1,100 kWh = the headline's usage, picked first. */
const CHIPS = [600, 1100, 2100] as const;
const DEFAULT_CHIP = 1;
const AREAS = ["houston", "dallas"] as const;
/** Same starting guess as the "Already on a plan?" tool (CurrentPlan.tsx). */
const DEFAULT_MONTHS_LEFT = 6;
const MAX_MONTHS_LEFT = 36;

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const cents = (n: number) => `${n.toFixed(1)}¢`;
/** "Bill-credit cliff" etc. Spanish comes from TRAP_LABELS; English labels are the trap's own words. */
const TRAP_EN: Record<string, string> = {
  credit: "a bill-credit cliff", minfee: "a minimum-use fee", cliff: "a price jump", cond: "it needs autopay",
  tier: "tiered prices", tou: "time-of-use prices", setup: "a setup fee",
};
const TRAP_ES: Record<string, string> = {
  credit: "un crédito en la factura que se pierde fácil", minfee: "un cargo por uso mínimo", cliff: "un salto de precio",
  cond: "pide pago automático", tier: "precios por niveles", tou: "precios por horario", setup: "un cargo de inicio",
};
const trapName = (key: string, lang: Lang) =>
  lang === "es" ? TRAP_ES[key] ?? TRAP_LABELS.es[key] ?? key : TRAP_EN[key] ?? key;

/** Arrow keys move the choice inside a radiogroup; only the checked radio is a Tab stop. */
function radioKeys(e: React.KeyboardEvent, i: number, count: number, choose: (i: number) => void) {
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const next = (i + step + count) % count;
  choose(next);
  const group = (e.currentTarget as HTMLElement).parentElement;
  (group?.children[next] as HTMLElement | undefined)?.focus();
}

function waitMonth(monthsLeft: number, lang: Lang): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + monthsLeft);
  return d.toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "long", year: "numeric" });
}

type Props = { boxes: Record<Area, AreaBox>; area: Area; onArea: (a: Area) => void; lang: Lang };

/**
 * The first screen's action: "What plan are you on?" + usage chips + area → "Check my plan".
 * The result shows on the same screen: what your plan really costs, the best plan for you, and switch now or wait
 * (switchMath with your plan's own exit fee), with "Switch for me" ready. Numbers come from actionBox() on the server.
 */
export function CheckBox({ boxes, area, onArea, lang }: Props) {
  const t = ACTION_WORDS[lang];
  const ids = useId();
  const box = boxes[area];
  const city = box.headline.city;
  const [q, setQ] = useState("");
  const [planId, setPlanId] = useState<string | null>(null);
  const [shopping, setShopping] = useState(false);
  const [chip, setChip] = useState(DEFAULT_CHIP);
  const [left, setLeft] = useState(DEFAULT_MONTHS_LEFT);
  const [checked, setChecked] = useState(false);
  const [needPlan, setNeedPlan] = useState(false);
  const [listOpen, setListOpen] = useState(true);
  const resultRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const plan = box.plans.find((p) => p.id === planId) ?? null;
  const matches = plan || shopping ? [] : searchPlans(box.plans, q);
  const showList = listOpen && matches.length > 0;
  const listId = `${ids}-list`;
  const focusOption = (k: number) => {
    const items = document.querySelectorAll<HTMLButtonElement>(`#${CSS.escape(listId)} button`);
    items[Math.max(0, Math.min(items.length - 1, k))]?.focus();
  };
  const listKeys = (e: React.KeyboardEvent, k: number) => {
    if (e.key === "ArrowDown") { e.preventDefault(); focusOption(k + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (k === 0) inputRef.current?.focus(); else focusOption(k - 1); }
    else if (e.key === "Escape") { e.preventDefault(); setListOpen(false); inputRef.current?.focus(); }
  };
  // the list closes when focus leaves the input + list together
  const closeOnLeave = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setListOpen(false);
  };
  const typed = q.trim().length > 0;

  const pick = (p: BoxPlan) => { setPlanId(p.id); setShopping(false); setNeedPlan(false); setQ(""); };
  const clearPlan = () => { setPlanId(null); setChecked(false); setQ(""); requestAnimationFrame(() => inputRef.current?.focus()); };
  // "Just shopping" skips the plan question and shows the best plan right away
  const toggleShopping = () => { const next = !shopping; setShopping(next); setPlanId(null); setNeedPlan(false); setChecked(next); };
  const switchArea = (a: Area) => { if (a === area) return; onArea(a); setPlanId(null); setChecked(false); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    let ready = Boolean(plan) || shopping;
    if (!ready && matches.length > 0) { pick(matches[0]); ready = true; }
    setNeedPlan(!ready);
    setChecked(ready);
    if (ready) showResult();
  };

  // a visitor with no Texas plan: fill in a real one from the list and run the same check
  const sample = box.plans.find((p) => p.id === box.sampleId) ?? null;
  const trySample = () => { if (!sample) return; pick(sample); setChecked(true); showResult(); };

  const showResult = () => {
    // keep the result in view on short screens (the card opens under the box)
    requestAnimationFrame(() => {
      const el = resultRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.bottom > window.innerHeight) {
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "nearest" });
      }
    });
  };

  const seg = "hx-chip";
  const on = "bg-ink text-paper";
  const off = "bg-tint text-ink hover:bg-marker-2";

  return (
    <div id="check" className="hx-box scroll-mt-24">
      <form onSubmit={submit} aria-label={t.boxTitle} noValidate>
        <div className="hx-box-grid">
          {/* 1. the plan you're on */}
          <div className="hx-plan">
            {plan ? <p className="hx-q">{t.planQ}</p> : <label htmlFor={`${ids}-q`} className="hx-q">{t.planQ}</label>}
            {plan ? (
              <div className="hx-input mt-2 flex items-center justify-between gap-2 bg-marker-2 px-4 py-2">
                <span className="min-w-0 truncate"><b>{plan.planName}</b> <span className="text-sm text-ink-2">· {providerTitle(plan.provider)}</span></span>
                <button type="button" onClick={clearPlan} className="shrink-0 px-1 text-sm font-semibold underline underline-offset-4">{t.change}</button>
              </div>
            ) : (
              <div className="relative mt-2 flex gap-2" onBlur={closeOnLeave}>
                <input
                  role="combobox" aria-expanded={showList} aria-controls={showList ? listId : undefined} aria-autocomplete="list"
                  onFocus={() => setListOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" && matches.length) { e.preventDefault(); setListOpen(true); requestAnimationFrame(() => focusOption(0)); }
                    else if (e.key === "Escape") setListOpen(false);
                  }}
                  ref={inputRef} id={`${ids}-q`} value={q} autoComplete="off" disabled={shopping}
                  onChange={(e) => { setQ(e.target.value); setListOpen(true); setNeedPlan(false); setChecked(false); }}
                  placeholder={shopping ? t.shoppingOn : t.placeholder}
                  aria-describedby={needPlan ? `${ids}-need` : undefined}
                  className="hx-input w-full min-w-0 bg-tint px-4 outline-none placeholder:text-ink-2 disabled:bg-ok-2 disabled:placeholder:text-ink"
                />
                <button type="button" onClick={toggleShopping} aria-pressed={shopping} className={`${seg} shrink-0 whitespace-nowrap ${shopping ? on : off}`}>
                  {t.shopping}
                </button>
                {showList && (
                  <ul id={listId} aria-label={t.planQ} className="hx-list absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-auto bg-paper py-1">
                    {matches.map((p, k) => (
                      <li key={p.id}>
                        <button type="button" onClick={() => pick(p)} onKeyDown={(e) => listKeys(e, k)} className="w-full px-3 py-2.5 text-left hover:bg-marker-2 focus-visible:bg-marker-2">
                          <b>{p.planName}</b> <span className="text-sm text-ink-2">· {providerTitle(p.provider)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {typed && !plan && !shopping && matches.length === 0 && <p className="mt-1 text-sm text-ink-2">{t.none(city)}</p>}
          </div>

          {/* 2. usage */}
          <fieldset className="hx-usage">
            <legend className="hx-q">{t.usageQ}</legend>
            <div role="radiogroup" aria-label={t.usageQ} className="mt-2 grid grid-cols-3 gap-1.5">
              {CHIPS.map((k, i) => (
                <button key={k} type="button" role="radio" aria-checked={chip === i} tabIndex={chip === i ? 0 : -1}
                  onClick={() => setChip(i)} onKeyDown={(e) => radioKeys(e, i, CHIPS.length, setChip)} className={`${seg} num ${chip === i ? on : off}`}>
                  {t.kwh(k)}
                </button>
              ))}
            </div>
          </fieldset>

          {/* 3. area */}
          <fieldset className="hx-area">
            <legend className="hx-q">{t.areaQ}</legend>
            <div role="radiogroup" aria-label={t.areaQ} className="mt-2 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.25fr)] gap-1.5">
              {AREAS.map((a, i) => (
                <button key={a} type="button" role="radio" aria-checked={area === a} tabIndex={area === a ? 0 : -1}
                  onClick={() => switchArea(a)} onKeyDown={(e) => radioKeys(e, i, AREAS.length, (n) => switchArea(AREAS[n]))} className={`${seg} whitespace-nowrap ${area === a ? on : off}`}>
                  {a === "houston" ? t.houston : t.dallas}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="hx-actions">
            <button type="submit" className="hx-go bg-marker px-5 text-ink">
              {t.check} <span aria-hidden="true">→</span>
            </button>
            {sample && (
              <button type="button" onClick={trySample} data-sample className="hx-sample font-semibold underline decoration-2 underline-offset-4 hover:bg-marker-2">{t.sample}</button>
            )}
          </div>
        </div>
        {needPlan && <p id={`${ids}-need`} role="alert" className="mt-2 text-sm font-semibold text-loss">{t.needPlan}</p>}
      </form>

      <div ref={resultRef} aria-live="polite" className="scroll-mb-4">
        {checked && (plan || shopping) && (
          <Result key={`${area}-${plan?.id ?? "shop"}`} plan={plan} best={box.best[chip]} kwh={CHIPS[chip]} city={city}
            area={area} lang={lang} left={left} setLeft={setLeft} />
        )}
      </div>
    </div>
  );
}

type ResultProps = {
  plan: BoxPlan | null; best: BoxBest; kwh: number; city: string; area: Area; lang: Lang;
  left: number; setLeft: (n: number) => void;
};

/** The wall's honesty line (same words, same lockedCompare() numbers) when the best plan is locked under 12 months.
 *  save = what switching saves a year, or null when the card shows no saving. The link opens the wall with its 12+ month filter on. */
export function BoxShortNote({ short, save, qs, lang, area }: { short: BoxShort; save: number | null; qs: string; lang: Lang; area: Area }) {
  const w = words(lang, area);
  return (
    <p role="note" data-testid="short-term" className="mt-3 max-w-3xl bg-marker-2 px-4 py-3 text-base leading-snug text-ink">
      {w.shortTerm(short.term, save === null ? null : money(save), short.gap >= 1 ? money(short.gap) : null, short.tied)}{" "}
      <Link href={`/wall?${qs}&${FILTER_KEYS.locked}=1`} className="font-semibold underline decoration-2 underline-offset-4">{w.showLocked}</Link>
    </p>
  );
}

/** The result card: real price, best plan, switch or wait, "Switch for me". */
function Result({ plan, best, kwh, city, area, lang, left, setLeft }: ResultProps) {
  const t = ACTION_WORDS[lang];
  const at = plan?.at[CHIPS.indexOf(kwh as (typeof CHIPS)[number])] ?? null;
  const qs = `kwh=${kwh}${area === "dallas" ? "&area=dallas" : ""}${lang === "es" ? "&lang=es" : ""}`;
  // switchMath only reads the exit fee from the pricing it is given
  const m = plan && at ? switchMath(at.annual, best.annual, { earlyTerminationFee: plan.fee } as PlanPricing, left) : null;
  const onBest = plan?.id === best.id;
  const stay = onBest || m?.verdict === "stay";
  const bestName = providerTitle(best.provider);

  return (
    <section aria-label={t.resultTitle} className="hx-result mt-4 bg-paper p-5 sm:p-7" data-result>
      {plan && at && (
        <>
          <div className="hx-big" aria-hidden="true">
            <span className="hx-big-k">{t.youPay}</span><span className="hx-big-k">{t.sticker}</span>
            <span className="num hx-big-real">{cents(at.cents)}</span><span className="num hx-big-sticker">{cents(plan.sticker)}</span>
          </div>
          <p className="mt-3 text-lg font-bold leading-snug sm:text-xl" data-real>
            {t.real(cents(at.cents), cents(plan.sticker)).map((part, i) => (i % 2 ? <span key={i} className="num text-loss">{part}</span> : part))}
          </p>
          <p className="mt-1 text-ink-2">{plan.trap ? t.trap(trapName(plan.trap, lang)) : t.noTrap}</p>
        </>
      )}
      {plan && !at && plan.unranked && <p className="text-lg font-bold leading-snug">{t.unranked[plan.unranked]}</p>}

      {stay ? (
        <div className="mt-3 bg-ok-2 p-3">
          <p className="text-lg font-extrabold">{onBest ? t.onBest : t.stay}</p>
          {!onBest && <p className="text-sm">{t.stayWhy(best.name)}</p>}
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-lg font-extrabold leading-snug">{t.best(best.name, bestName)}</p>
          {m && <p className="num hx-save mt-2" aria-hidden="true">+${Math.round(m.extraPerYear).toLocaleString("en-US")}<span className="ml-2 align-middle font-sans text-base font-bold tracking-normal text-ink">{t.savesBig}</span></p>}
          {m ? <p className="mt-0.5" data-saves>{t.saves(m.extraPerYear)}</p> : <p className="mt-0.5">{t.bestShop(cents(best.cents), best.annual)}</p>}
        </div>
      )}

      {best.short && <BoxShortNote short={best.short} save={m && !stay ? m.extraPerYear : null} qs={qs} lang={lang} area={area} />}

      {m && !stay && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 bg-tint p-3">
          <label className="flex items-center gap-2 text-sm font-semibold">
            {t.left}
            <input type="number" inputMode="numeric" min={0} max={MAX_MONTHS_LEFT} value={left}
              onChange={(e) => setLeft(Math.max(0, Math.min(MAX_MONTHS_LEFT, Math.round(Number(e.target.value) || 0))))}
              className="num min-h-10 w-16 bg-paper px-2 text-base outline-none" />
          </label>
          <p className="basis-full font-semibold" data-verdict>
            {m.verdict === "wait" ? t.wait(waitMonth(left, lang), m.fee) : m.fee === 0 ? t.switchFree : t.switchNow(m.fee, m.paybackMonths ?? 0)}
          </p>
        </div>
      )}

      {!stay && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          {best.signup ? (
            <SwitchButton plan={{ id: best.id, provider: bestName, planName: best.name }} pricing={best.pricing} signup={best.signup}
              eflUrl={best.efl ?? undefined} qs={qs} lang={lang}
              className="min-h-12 bg-ink px-5 text-lg font-extrabold text-paper hover:bg-ink-2" />
          ) : null}
          <Link href={`/plan/${best.id}?${qs}`} className="font-semibold underline decoration-2 underline-offset-4 hover:bg-marker-2">{t.seeMath}</Link>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-2">{t.basis(kwh, city)}</p>
    </section>
  );
}
