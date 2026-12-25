import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KitActions } from "@/components/SwitchKit";
import { PrintButton } from "@/components/PrintButton";
import { cardUrl, pageMeta } from "@/lib/alternates";
import { annualCost } from "@/lib/bill";
import { notFirm } from "@/lib/compare";
import { asLang } from "@/lib/i18n";
import { monthsFromParam } from "@/lib/months";
import { providerTitle } from "@/lib/names";
import { realTouShares } from "@/lib/meter";
import { billQs, parseWallParams, readKwh } from "@/lib/params";
import { areaOf, planById } from "@/lib/plans/data";
import { yearFor } from "@/lib/rank";
import { clipText, contractEnd, endText, feeLine, reminderEnd, signupUrl, trapLines } from "@/lib/switchKit";
import { SWITCH_WORDS } from "@/lib/switchWords";

/** Reads ?kwh= and ?kit= from the URL, so it renders per request. */
export const instant = false;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params, searchParams }: PageProps<"/switch/[id]">): Promise<Metadata> {
  const { id } = await params;
  const sp = await searchParams;
  const lang = asLang(one(sp.lang));
  const rec = planById(id);
  const t = SWITCH_WORDS[lang];
  // a personal checklist, not a page for search engines
  if (!rec) return { title: "Wattch", description: t.desc, robots: { index: false } };
  return {
    ...pageMeta(`/switch/${rec.meta.id}`, sp, { title: t.title(rec.meta.planName), description: t.desc, card: cardUrl(sp, { area: areaOf(rec.meta.id) ?? "houston" }) }),
    robots: { index: false },
  };
}

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default async function SwitchSheet({ params, searchParams }: PageProps<"/switch/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const rec = planById(id);
  if (!rec?.pricing) notFound();
  const p = rec.pricing;
  const { filters, lang, meter } = parseWallParams((k) => one(sp[k]));
  const t = SWITCH_WORDS[lang];
  const area = areaOf(id) ?? "houston";
  const { kwh } = readKwh(one(sp.kwh));
  const seasons = one(sp.flat) !== "1";
  const mine = monthsFromParam(one(sp.m));
  const withConditional = one(sp.noauto) !== "1";
  const months = mine ?? yearFor(kwh, seasons, area);
  const year = annualCost(p, months, { includeConditional: withConditional, touSharesByMonth: realTouShares(id, p, meter) });
  const used = months.reduce((s, m) => s + m, 0);
  const real = used > 0 ? `${((year / used) * 100).toFixed(1)}¢` : "–";
  const who = providerTitle(rec.meta.provider);
  const plan = { id, provider: who, planName: rec.meta.planName };
  const signup = signupUrl(rec.meta);
  await connection(); // today's date is read per visit, never saved into the page
  const end = endText(contractEnd(new Date(), p.termMonths), lang);
  const kit = one(sp.kit) === "1";
  const copied = one(sp.copied) === "1";
  const back = billQs({ kwh, seasons, months: mine, meter, withConditional, area, filters, lang });
  const box = "inline-block h-4 w-4 shrink-0 translate-y-1 bg-paper shadow-[inset_0_0_0_2px_var(--ink)]";

  return (
    <div lang={lang} className="mx-auto max-w-3xl px-5 pt-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/wall?${back}`} className="-my-3 inline-block py-3 text-sm font-medium text-ink-2 hover:text-ink">{t.back}</Link>
        <PrintButton lang={lang} />
      </div>
      <h1 className="display mt-3 text-3xl font-extrabold leading-tight sm:text-5xl">{t.h1(rec.meta.planName)}</h1>
      <p className="mt-1 text-ink-2">{t.sub(who, id, p.termMonths)}</p>

      {kit && (
        <section aria-labelledby="did" className="no-print mt-5 rounded-sm bg-ok-2 p-5">
          <h2 id="did" className="text-lg font-bold">{t.didTitle}</h2>
          <ul className="mt-2 space-y-1">
            <li>✓ {t.didOpen(who)}</li>
            <li>{copied ? `✓ ${t.didCopy}` : t.didNoCopy}</li>
            <li>✓ {t.didIcs(endText(new Date(reminderEnd(new Date(), p.termMonths).getTime() - 30 * 86400000), lang), p.termMonths)}</li>
          </ul>
          <p className="mt-2 text-sm text-ink-2">{t.didBlocked}</p>
        </section>
      )}

      <div className="mt-5">
        <KitActions plan={plan} pricing={p} signup={signup} eflUrl={rec.meta.eflUrl} lang={lang} />
      </div>

      <section className="mt-6 rounded-sm bg-paper p-5 shadow-[var(--shadow-rule)]">
        <h2 className="text-lg font-bold">{t.planId}</h2>
        <p className="num mt-1 select-all break-words">{clipText(plan, lang)}</p>
      </section>

      <section className="mt-4 rounded-sm bg-paper p-5 shadow-[var(--shadow-rule)]">
        <h2 className="text-lg font-bold">{t.costTitle}</h2>
        <p className="mt-1">{t.costLine(`${kwh.toLocaleString("en-US")} kWh`, money(year), money(year / 12))}</p>
        <p className="mt-1">{t.centsLine(real, `${rec.meta.ptc.k1000.toFixed(1)}¢`)}</p>
        {notFirm(rec) && <p className="mt-2 text-sm text-ink-2">{t.notRanked}</p>}
      </section>

      <section className="mt-4 rounded-sm bg-paper p-5 shadow-[var(--shadow-rule)]">
        <h2 className="text-lg font-bold">{t.checkTitle}</h2>
        <ul className="mt-3 space-y-3">
          <li className="flex gap-3"><span aria-hidden className={box} />{t.c1(rec.meta.planName, id)}</li>
          <li className="flex gap-3"><span aria-hidden className={box} />{t.c2(`${p.labelAvg.k1000.toFixed(1)}¢`)}</li>
          <li className="flex gap-3"><span aria-hidden className={box} /><span><b>{t.c3}</b> {feeLine(p, lang)}</span></li>
          <li className="flex gap-3"><span aria-hidden className={box} /><span><b>{t.c4}</b>
            <ul className="mt-1 list-disc space-y-1 pl-5">{trapLines(p, lang).map((x) => <li key={x}>{x}</li>)}</ul></span></li>
          <li className="flex gap-3"><span aria-hidden className={box} /><span>{t.c5(p.termMonths, end)}{p.termMonths <= 3 && <> <b>{t.short(p.termMonths)}</b></>}</span></li>
          <li className="flex gap-3"><span aria-hidden className={box} /><span><b>{t.c6}</b>{" "}
            <a href={rec.meta.eflUrl} target="_blank" rel="noopener noreferrer" className="break-all underline decoration-2 underline-offset-2">{rec.meta.eflUrl}</a></span></li>
        </ul>
      </section>

      <p className="mt-4 font-semibold">{t.notSigned(who)}</p>
    </div>
  );
}
