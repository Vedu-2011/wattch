/** "What Power to Choose hides at first" on /how. Every number is computed from the read labels (src/lib/defaultPage.ts). */
import { defaultPageGap } from "@/lib/defaultPage";
import { headline } from "@/lib/headline";
import { HOW_WORDS } from "@/lib/howWords";
import type { Lang } from "@/lib/i18n";
import { LIST_DATE } from "@/lib/listDate";
import { hasCliff } from "@/lib/rank";
import { clientPlans } from "@/lib/plans/data";

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** Houston only: that is the area with a saved copy of the state's page to check the filter against. */
export function DefaultPageNote({ lang }: { lang: Lang }) {
  const t = HOW_WORDS[lang];
  const plans = clientPlans("houston");
  const h = headline(plans, "houston");
  const d = defaultPageGap(plans, "houston");
  // the sentence is only true while the lowest advertised plan is a bill-credit plan and the default page's gap is smaller
  if (!h.pick || !d || !hasCliff(h.pick.plan.pricing!) || d.mostOver >= h.gap / 2) return null;
  const terms = new Set(d.lowest.map((r) => r.plan.pricing!.termMonths));
  const [months] = terms;
  return (
    <section id="default-page" aria-labelledby="default-page-h" className="mt-12 scroll-mt-6">
      <h2 id="default-page-h" className="display text-3xl">{t.hiddenH}</h2>
      <p className="mt-2 max-w-prose">{t.hiddenIntro(h.pick.plan.planName)}</p>
      <p className="mt-3 max-w-prose text-ink-2">
        {t.hiddenDefault(d.lowest.length, String(d.cents), usd(d.mostOver), h.kwh.toLocaleString("en-US"))}{" "}
        {terms.size === 1 && months !== null && months < 12 && <>{t.hiddenShort(d.lowest.length, months)} </>}
        {t.hiddenFull(String(h.pick.plan.ptc.k1000), usd(h.gap))}
      </p>
      <p className="mt-3 max-w-prose text-sm text-ink-2">{t.hiddenHow(LIST_DATE[lang])}</p>
    </section>
  );
}
