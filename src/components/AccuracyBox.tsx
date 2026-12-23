/**
 * "How accurate is the reader?" on /how: the AI alone (data/study, via accuracyFacts()) beside the whole live pipeline
 * (each area's plan data, via labelCounts()). Every rate and range is worked out from those counts; none typed here.
 */
import { HOW_WORDS } from "@/lib/howWords";
import { labelCounts } from "@/lib/plans/data";
import { AREAS } from "@/lib/plans/ptc";
import { type Interval, accuracyFacts, interval, pct } from "@/lib/study/accuracy";

export function AccuracyBox({ lang = "en" }: { lang?: "en" | "es" }) {
  const t = HOW_WORDS[lang];
  const f = accuracyFacts();
  const range = (i: Interval) => t.accCi(pct(i.ciLow), pct(i.ciHigh), i.k, i.n);
  const sides = [
    { h: t.accAloneH, rows: [{ i: interval(f.verified.k, f.verified.n), label: t.accVerified(f.runs) }] },
    {
      h: t.accLiveH,
      rows: (["houston", "dallas"] as const).map((a) => {
        const c = labelCounts(a);
        return { i: interval(c.verified, c.total), label: t.accLive(AREAS[a].city) };
      }),
    },
  ];
  const same = interval(f.sameVerdict.k, f.sameVerdict.n);
  return (
    <section id="accuracy" aria-labelledby="accuracy-h" className="mt-12 scroll-mt-6 rounded-3xl bg-tint p-5 sm:p-7">
      <h2 id="accuracy-h" className="display text-3xl">{t.accH}</h2>
      <p className="mt-2 max-w-prose text-ink-2">{t.accIntro(f.labels, f.runs)}</p>
      <div id="alone-vs-pipeline" className="mt-5 grid gap-3 sm:grid-cols-[2fr_3fr]">
        {sides.map((s) => (
          <div key={s.h} className="rounded-2xl bg-paper p-4 shadow-[var(--shadow-rule)] sm:p-5">
            <h3 className="font-bold leading-snug">{s.h}</h3>
            <div className={`mt-3 grid gap-5 ${s.rows.length > 1 ? "sm:grid-cols-2" : ""}`}>
              {s.rows.map((r) => (
                <div key={r.label}>
                  <p className="num display text-4xl font-extrabold leading-none">{pct(r.i.rate)}</p>
                  <p className="mt-1 font-semibold leading-snug">{r.label}</p>
                  <p className="num mt-1 text-sm text-ink-2">{range(r.i)}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p id="why-they-differ" className="mt-4 max-w-prose font-medium">{t.accWhy}</p>
      <p className="mt-4 max-w-prose"><span className="num font-bold">{pct(same.rate)}</span> {t.accSame(f.runs)} (<span className="num">{range(same).replace(/\.$/, "")}</span>).</p>
      <p className="mt-4 max-w-prose">{t.accSpot(f.spotSample, t.accOf(f.spotTerm.agree, f.spotTerm.checked), t.accOf(f.spotFee.agree, f.spotFee.checked))}</p>
      <p className="mt-2 max-w-prose text-sm text-ink-2">{t.accLimit} {t.accCost(f.dollars.toFixed(2))}</p>
    </section>
  );
}
