/** "Zero-cent plans with a monthly fee" on /how. Every number comes from data/study/fixed-fee.json (scripts/fixed-fee-check.ts). */
import Link from "next/link";
import study from "../../../data/study/fixed-fee.json";
import { HOW_WORDS } from "@/lib/howWords";
import type { Lang } from "@/lib/i18n";
import { providerTitle } from "@/lib/names";
import type { FixedFeeArea } from "@/lib/study/fixedFee";

const k = (n: number) => n.toLocaleString("en-US");
const usd = (n: number) => `$${k(Math.round(n))}`;
/** the headline home: the plan link opens at this usage */
const TYPICAL = 1100;

export function FixedFeeNote({ lang, areas = study.areas as FixedFeeArea[] }: { lang: Lang; areas?: FixedFeeArea[] }) {
  const t = HOW_WORDS[lang];
  const shown = areas.flatMap((a) => a.found.filter((p) => p.years.length).map((p) => ({ a, p })));
  if (!shown.length) return null;
  const limits = shown.flatMap(({ p }) => (p.includedKwh === null ? [] : [p.includedKwh]));
  const unread = areas.reduce((s, a) => s + a.listed - a.withPrices, 0);
  return (
    <section id="zero-cent" aria-labelledby="zero-cent-h" className="mt-12 scroll-mt-6">
      <h2 id="zero-cent-h" className="display text-3xl">{t.zeroH}</h2>
      <p className="mt-2 max-w-prose text-ink-2">{t.zeroIntro}</p>
      {shown.map(({ a, p }) => {
        // the cheapest plan is often a short one, so also compare with plans locked for 12+ months
        const locked = p.years.flatMap((y) => (y.best.termMonths < 12 && y.overBestLocked !== null && y.overBestLocked > 0 ? [{ kwh: k(y.kwh), more: usd(y.overBestLocked) }] : []));
        return (
          <div key={p.id} className="mt-6">
            <h3 className="display text-xl">
              <Link href={`/plan/${p.id}?${a.area === "houston" ? "" : `area=${a.area}&`}kwh=${TYPICAL}${lang === "es" ? "&lang=es" : ""}`} className="underline-offset-4 hover:underline">{a.city}: {p.planName} · {providerTitle(p.provider)}</Link>
            </h3>
            <p className="mt-1 max-w-prose">{p.includedKwh === null || p.overCents === null ? t.zeroNoLimit(String(p.feeDollars)) : t.zeroTerms(String(p.feeDollars), k(p.includedKwh), String(p.overCents))}</p>
            <table className="mt-3 w-full max-w-prose text-left">
              <thead className="text-sm text-ink-2">
                <tr><th className="py-1 pr-2 font-medium">{t.zeroUse}</th><th className="pr-2 font-medium">{t.zeroYear}</th><th className="pr-2 font-medium">{t.zeroPlace}</th><th className="font-medium">{t.zeroOver}</th></tr>
              </thead>
              <tbody className="num">
                {p.years.map((y) => (
                  <tr key={y.kwh}>
                    <td className="py-1 pr-2">{k(y.kwh)} kWh</td><td className="pr-2 font-semibold">{usd(y.annual)}</td><td className="pr-2">{t.zeroPlaceOf(y.place, y.of)}</td><td>{usd(y.overBest)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {locked.length > 0 && (
              <p className="mt-2 max-w-prose text-sm text-ink-2">{t.zeroLocked(locked)}</p>
            )}
          </div>
        );
      })}
      <p className="mt-4 max-w-prose text-sm text-ink-2">{limits.length > 0 && <>{t.zeroSmallest(k(Math.min(...limits)))} </>}{t.zeroLeftOut(unread)}</p>
    </section>
  );
}
