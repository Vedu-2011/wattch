import type { Metadata } from "next";
import { cardUrl, langPair, shareMeta } from "@/lib/alternates";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CliffChart } from "@/components/CliffChart";
import { Fresh } from "@/components/Fresh";
import { priceDrift } from "@/lib/priceDrift";
import { HighlightScope, HoverKey, LabelText } from "@/components/Highlight";
import { LiveCheck } from "@/components/LiveCheck";
import { canRecheck } from "@/lib/plans/recheck";
import { isListed } from "@/lib/plans/delisted";
import { delistedDate } from "@/lib/delistedDate";
import { PrintButton } from "@/components/PrintButton";
import { ShareLink } from "@/components/ShareLink";
import { SwitchButton } from "@/components/SwitchKit";
import { YearBars } from "@/components/YearBars";
import { annualCost, billLines, monthlyBill } from "@/lib/bill";
import { notFirm } from "@/lib/compare";
import { explainBill } from "@/lib/bill/explain";
import { asLang } from "@/lib/i18n";
import { LABEL_SUMMARY } from "@/lib/labelWords";
import { PLAN_WORDS, lineLabel } from "@/lib/planWords";
import { questions } from "@/lib/questions";
import { whyLine, yearFor } from "@/lib/rank";
import { belongs, labelSegments } from "@/lib/finePrint";
import { monthsFromParam } from "@/lib/months";
import { realHeadlineShare, realTouShares } from "@/lib/meter";
import { PLAN_HOURS } from "@/lib/meter/touHours";
import { billQs, parseWallParams, readKwh } from "@/lib/params";
import { areaOf, labelText, planById, signupLinks } from "@/lib/plans/data";
import { AREAS } from "@/lib/plans/ptc";
import { providerTitle, shortProvider as tidyName } from "@/lib/names";
import { SWITCH_WORDS } from "@/lib/switchWords";

/** Reads ?kwh= from the URL, so it renders per request. */
export const instant = false;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params, searchParams }: PageProps<"/plan/[id]">): Promise<Metadata> {
  const { id } = await params;
  const sp = await searchParams;
  const rec = planById(id);
  const es = asLang(one(sp.lang)) === "es";
  // the page streams (loading screen first), so it can't answer 404 — tell search engines not to index it instead
  if (!rec) return { title: es ? "Wattch — plan no encontrado" : "Wattch — plan not found", robots: { index: false } };
  const who = tidyName(rec.meta.provider);
  const area = areaOf(rec.meta.id) ?? "houston";
  const city = AREAS[area].city;
  const yr = rec.pricing ? Math.round(annualCost(rec.pricing, yearFor(1100, true, area))).toLocaleString("en-US") : "";
  // a firm "really costs $X a year" only for plans Wattch ranks
  const description = rec.pricing && !notFirm(rec)
    ? es
      ? `${rec.meta.planName} (${who}) se anuncia a ${rec.meta.ptc.k1000}¢. Con 1,100 kWh al mes durante un año en ${city}, en realidad cuesta $${yr} al año.`
      : `${rec.meta.planName} (${who}) is advertised at ${rec.meta.ptc.k1000}¢. At 1,100 kWh a month through a ${city} year it really costs $${yr} a year.`
    : rec.check.status === "unread"
      ? es ? `${rec.meta.planName} de ${who}: Wattch todavía no pudo leer su letra pequeña.` : `${rec.meta.planName} from ${who}: Wattch couldn't read its fine print yet.`
      : rec.check.status === "mismatch"
      ? es ? `${rec.meta.planName} de ${who}: los cargos de su letra pequeña no dan los precios que ella imprime, así que Wattch no lo pone en la lista.` : `${rec.meta.planName} from ${who}: its fine print's charges don't add up to the prices it prints, so Wattch doesn't rank it.`
      : es ? `${rec.meta.planName} de ${who}: la letra pequeña, leída y revisada.` : `${rec.meta.planName} from ${who}: the fine print, read and checked.`;
  // "checked" only once Wattch has actually read the label
  const tag = rec.check.status === "unread" ? (es ? "letra pequeña sin leer" : "fine print not read yet")
    : rec.check.status === "mismatch" ? (es ? "su letra pequeña no cuadra" : "its fine print doesn't add up")
    : (es ? "la letra pequeña, revisada" : "the fine print, checked");
  // a plan that left Power to Choose says so first in its preview
  const gone = isListed(rec.meta.id) ? "" : es ? "Ya no está en Power to Choose. " : "No longer on Power to Choose. ";
  return { title: `${rec.meta.planName} — ${tag} · Wattch`, description: gone + description, alternates: langPair(`/plan/${id}`, sp), ...shareMeta(`${cardUrl(sp, { area })}&plan=${encodeURIComponent(id)}`) };
}

export default async function PlanPage({ params, searchParams }: PageProps<"/plan/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const rec = planById(id);
  if (!rec) notFound();
  const { kwh } = readKwh(one(sp.kwh));
  const seasons = one(sp.flat) !== "1";
  const p = rec.pricing;
  const mine = monthsFromParam(one(sp.m));
  const area = areaOf(id) ?? "houston";
  if (area !== "houston" && one(sp.area) !== area) {
    // a bare link to a Dallas plan: add ?area= so the header, the back link and every other link agree on the area
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q.set(k, v);
    q.set("area", area);
    redirect(`/plan/${id}?${q.toString()}`);
  }
  const { city, utility } = AREAS[area];
  const { filters, lang, meter } = parseWallParams((k) => one(sp[k]));
  const es = lang === "es";
  const t = PLAN_WORDS[lang];
  const months = mine ?? yearFor(kwh, seasons, area);
  const asks = p ? questions(p, months, 4, lang) : [];
  const withConditional = one(sp.noauto) !== "1";
  const opts = { includeConditional: withConditional };
  const whyAll = p ? explainBill(p, kwh, { ...opts, utility, lang }) : [];
  const lineWhy = new Map(whyAll.map((w) => [w.key, w.text]));
  const missed = whyAll.filter((w) => w.key.startsWith("missed-"));
  const real = p ? realHeadlineShare(id, p, meter, months) : null;
  const year = p ? annualCost(p, months, { ...opts, touSharesByMonth: realTouShares(id, p, meter) }) : 0;
  const meterNote = !p || !p.touPeriods.length ? null : !meter ? t.labelSplitOnly(!!PLAN_HOURS[id]) : real ? t.meterReal(es ? real.es : real.en, Math.round(real.real * 100), Math.round(real.label * 100)) : t.meterCant;
  const loose = notFirm(rec); // variable / prepaid / not verified: the yearly number is only a rough guide
  const why = p ? whyLine(p, months, lang) : null;
  const line = p?.credits.filter((c) => !c.conditional && c.minKwh > 0).sort((a, b) => b.dollars - a.dollars)[0]?.minKwh;
  const back = billQs({ kwh, seasons, months: mine, meter, withConditional, area, filters, lang });
  // same rule as the wall: only plans Wattch ranks (verified, firm price, still listed) get the switch button
  const link = p ? signupLinks(area)[id] : undefined;
  const text = p ? labelText(id) : null;
  const fp = p && text ? labelSegments(text, p, { tduFilled: rec.check.tduFilled }) : null;
  const marks = fp ? fp.segments.filter((x) => x.key).length : 0;
  const found = (key: string) => !!fp && Object.entries(fp.found).some(([k, n]) => n > 0 && belongs(k, key));
  const read = new Date(rec.read.fetchedAt).toLocaleString(es ? "es-US" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
  const k = (n: number) => n.toLocaleString("en-US");
  return (
    <HighlightScope es={es}>
    <div lang={lang} className="mx-auto max-w-4xl px-5 pt-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3"><Link href={`/wall?${back}`} className="-my-3 inline-block whitespace-nowrap py-3 text-sm font-medium text-ink-2 hover:text-ink">{t.all}</Link><span className="flex items-center gap-2"><ShareLink title={`${rec.meta.planName} · Wattch`} lang={lang} /><PrintButton lang={lang} /></span></div>
      <h1 className="display mt-3 text-4xl leading-none sm:text-6xl">{rec.meta.planName}</h1>
      <p className="mt-1 text-ink-2">{rec.meta.provider} · {es ? ({ Fixed: "Precio fijo", Variable: "Precio variable" } as Record<string, string>)[rec.meta.rateType] ?? rec.meta.rateType : rec.meta.rateType} {p ? `· ${t.months(p.termMonths)} ` : ""}· {t.renewable(rec.meta.renewablePct)}</p>
      {!isListed(rec.meta.id) && <p role="note" className="mt-3 rounded-2xl bg-marker-2 px-4 py-3 text-sm font-medium">{t.delisted(delistedDate(lang))}</p>}
      {p && link && (
        <div className="no-print mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <SwitchButton plan={{ id, provider: providerTitle(rec.meta.provider), planName: rec.meta.planName }} pricing={p} signup={link.signup} eflUrl={link.efl} qs={back} lang={lang} className="rounded-sm bg-marker px-5 py-2.5 font-bold text-ink" />
          <p className="max-w-md text-sm text-ink-2">{SWITCH_WORDS[lang].buttonNote(providerTitle(rec.meta.provider))}</p>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-[1.2fr_1fr]">
        <section className="rounded-3xl bg-paper p-5 shadow-[var(--shadow-rule)]">
          <h2 className="display text-xl sm:text-2xl">{t.checkTitle}</h2>
          {rec.check.rows.length ? (
            <table className="mt-3 w-full text-left">
              <thead className="text-sm text-ink-2"><tr><th className="py-1 font-medium">{t.usage}</th><th className="font-medium">{t.says}</th><th className="font-medium">{t.ours}</th><th><span className="sr-only">{t.match}</span></th></tr></thead>
              <tbody className="num">
                {rec.check.rows.map((r) => (
                  <HoverKey as="tr" k={`avg-${r.kwh}`} found={found(`avg-${r.kwh}`)} key={r.kwh}>
                    <td className="py-1 pl-1">{k(r.kwh)} kWh</td><td>{r.printed.toFixed(1)}¢</td><td>{r.ours.toFixed(1)}¢</td>
                    <td className={r.ok ? "text-ok" : "text-loss"}>{r.ok ? "✓" : "✕"}</td>
                  </HoverKey>
                ))}
              </tbody>
            </table>
          ) : null}
          <p className={`mt-3 rounded-2xl px-3 py-2 text-sm font-medium ${rec.check.status === "verified" ? "bg-ok-2" : "bg-marker-2"}`}>
            {rec.check.status === "verified" ? t.verified : rec.check.status === "unread" ? t.unread : t.notVerified(rec.check.message)}
          </p>
          {rec.check.status === "verified" && (rec.check.tduFilled || !rec.read.parsedBy.startsWith("claude")) && (
            <p className="mt-2 text-sm text-ink-2" lang="en">{rec.check.message}</p>
          )}
          {canRecheck(rec) && <div className="no-print"><LiveCheck id={id} lang={lang} /></div>}
          <p className="mt-3 text-xs text-ink-2">
            {rec.check.status !== "unread" && <>
            {t.fetched(read)}{/* "3 hours ago" is wrong on paper, so print shows the date only */}<span className="no-print"> (<Fresh at={rec.read.fetchedAt} prefix="" lang={lang} />)</span> {rec.read.via === "anakin" ? t.viaAnakin : t.viaDirect} ·{" "}
            {t.readBy(rec.read.parsedBy)}.{" "}
            </>}
            <a className="underline" href={rec.meta.eflUrl} target="_blank" rel="noreferrer">{t.original}</a>
          </p>
          <p id="label-summary" className="mt-2 text-xs text-ink-2">{LABEL_SUMMARY[lang]}</p>
          <p className="mt-2 text-xs text-ink-2">{priceDrift(lang, area)}</p>
        </section>
        {p && (
          <section className="rounded-3xl bg-paper p-5 shadow-[var(--shadow-rule)]">
            <h2 className="display text-xl sm:text-2xl">{t.billAt} <span className="num">{k(kwh)}</span> kWh</h2>
            {meter && p.touPeriods.length > 0 && <p className="mt-1 text-xs text-ink-2">{t.billAtLabelSplit}</p>}
            <ul className="num mt-3 space-y-1 text-sm">
              {billLines(p, kwh, opts).map((l, i) => (
                <HoverKey key={i} k={l.key} found={found(l.key)} className="-mx-1.5 block px-1.5 py-0.5">
                  <span className="flex justify-between gap-3">
                    <span className="font-sans" lang={es && lineLabel(l, lang) === l.label && !/^(energy|base|tdu)/.test(l.key) ? "en" : undefined}>{lineLabel(l, lang)}{found(l.key) ? <span aria-hidden className="ml-1.5 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-sm bg-marker" /> : null}</span>
                    <span className={`whitespace-nowrap ${l.dollars < 0 ? "text-ok" : ""}`}>{l.dollars < 0 ? "−" : ""}${Math.abs(l.dollars).toFixed(2)}</span>
                  </span>
                  {lineWhy.get(l.key) && <span className="mt-0.5 block font-sans text-xs leading-snug text-ink-2">{lineWhy.get(l.key)}</span>}
                </HoverKey>
              ))}
              <li className="mt-2 flex justify-between rounded-xl bg-tint px-2 py-1.5 text-base font-semibold"><span className="font-sans">{t.total}</span><span>${monthlyBill(p, kwh, opts).toFixed(2)}</span></li>
            </ul>
            {missed.map((m) => <p key={m.key} className="mt-2 rounded-xl bg-loss-2 px-3 py-2 text-sm font-medium">{m.text}</p>)}
          </section>
        )}
      </div>

      {fp && text && (
        <section className="no-print mt-4 rounded-3xl bg-paper p-5 shadow-[var(--shadow-rule)]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="display text-xl sm:text-2xl">{t.fpTitle}</h2>
            <p className="text-sm text-ink-2"><span className="num">{marks}</span> {t.fpFound}</p>
          </div>
          <p className="mt-1 text-sm text-ink-2">
            <mark className="bg-marker px-1 text-ink">{t.yellow}</mark> {t.yellowIs}{" "}
            <mark className="bg-ok-2 px-1 text-ink">{t.green}</mark> {t.greenIs}{" "}
            {t.hoverHint}
          </p>
          {t.langNote && <p className="mt-1 text-sm text-ink-2">{t.langNote}</p>}
          {rec.check.tduFilled && <p className="mt-1 text-sm text-ink-2">{t.tduFilled(utility)}</p>}
          {marks < 3 && <p className="mt-1 text-sm text-ink-2">{t.formFields}</p>}
          <div className="mt-3"><LabelText segments={fp.segments} /></div>
          <p className="mt-2 text-xs text-ink-2">{t.exact(rec.read.via === "anakin")}</p>
        </section>
      )}

      {p && (
        <section className="print-plain mt-4 rounded-3xl bg-ink p-5 text-paper shadow-[var(--shadow-label)] sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="display text-xl sm:text-2xl">{t.yearTitle}</h2>
            <p className="num text-3xl font-semibold text-marker">${Math.round(year).toLocaleString("en-US")}<span className="text-sm text-paper/70">{t.perYr}</span></p>
          </div>
          {loose && <p role="note" className="mt-2 rounded-2xl bg-marker-2 px-3 py-2 text-sm font-medium text-ink">{t.notFirm(loose)}</p>}
          <p className="mt-1 text-sm text-paper/70">
            {mine ? (meter ? t.meterMine : t.mine) : seasons ? t.shaped(k(kwh), city, area === "dallas") : t.flat(k(kwh))}{" "}
            <Link className="no-print underline underline-offset-4" href={`/plan/${id}?${billQs({ kwh, seasons: !seasons, withConditional, area, filters, lang })}`}>{seasons ? t.toFlat : t.toSeasons(city)}</Link>
          </p>
          {meterNote && <p role="note" className="mt-3 rounded-2xl bg-marker-2 px-3 py-2 text-sm font-medium text-ink">{meterNote}</p>}
          {why && <p className="mt-3 text-lg font-semibold"><span className="text-marker">{t.why}</span> {why}</p>}
          <div className="no-print mt-4"><YearBars months={months} line={line} lineLabel={line ? t.creditNeeds(k(line)) : undefined} dark lang={lang} /></div>
        </section>
      )}

      {asks.length > 0 && (
        <section className="mt-4 rounded-3xl bg-paper p-5 shadow-[var(--shadow-rule)]">
          <h2 className="display text-xl sm:text-2xl">{t.askTitle}</h2>
          <ol className="mt-3 space-y-3">
            {asks.map((a, i) => (
              <li key={a.key} className="flex gap-3">
                <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-marker-2 text-sm font-bold">{i + 1}</span>
                <div>
                  <p className="font-semibold">{a.q}</p>
                  <p className="text-sm text-ink-2">{a.why}{a.key === "short" && <> <Link href={`/remind?plan=${encodeURIComponent(rec.meta.planName)}${es ? "&lang=es" : ""}`} className="no-print font-medium underline underline-offset-4">{t.remind}</Link></>}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-ink-2">{t.askBy}</p>
        </section>
      )}

      {p && (
        <section className="no-print mt-4 rounded-3xl bg-paper p-5 shadow-[var(--shadow-rule)]">
          <h2 className="display text-xl sm:text-2xl">{t.curveTitle}</h2>
          <p className="text-sm text-ink-2">{t.curveHint}</p>
          <div className="mt-3"><CliffChart pricing={p} kwh={kwh} lang={lang} /></div>
        </section>
      )}

      {p && p.notes.length > 0 && (
        <section className="no-print mt-4 rounded-3xl bg-marker-2 p-5">
          <h2 className="display text-xl sm:text-2xl">{t.notesTitle}</h2>
          <ul lang="en" className="mt-2 list-disc space-y-1 pl-5">{p.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
          <p className="mt-2 text-xs text-ink-2">{t.notesBy}</p>
        </section>
      )}
      <p className="mt-4 hidden text-xs print:block">
        {rec.check.status === "unread" ? t.printedUnread(id) : t.printed(id, read)} {t.originalLabel} {rec.meta.eflUrl}
      </p>
    </div>
    </HighlightScope>
  );
}
