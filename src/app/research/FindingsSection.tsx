import data from "../../../data/study/findings.json";
import type { Findings, Gap } from "@/lib/findings";
import { FINDINGS_WORDS, signed } from "@/lib/findingsWords";
import { AREAS } from "@/lib/plans/ptc";
import { YEAR_KWH } from "@/lib/research";

const f: Findings = data;
const AREA_KEYS = ["houston", "dallas"] as const;
const medians = AREA_KEYS.flatMap((a) => YEAR_KWH.flatMap((k) => { const s = f.areas[a].sizes[`${k}`]; return [s.gapCredit.median, s.gapOther.median]; }));
// one scale for both areas, always holding zero (the advertised price)
const LO = Math.min(0, ...medians), HI = Math.max(0, ...medians);
const pos = (v: number) => ((v - LO) / (HI - LO)) * 100;

/** One bar from the zero line, its value beside it. Hover adds the range, which the table below holds too. */
function Bar({ name, gap, credit, tip }: { name: string; gap: Gap; credit: boolean; tip: string }) {
  const end = Math.max(0, gap.median);
  return (
    <li className="group relative h-6">
      <span className="sr-only">{name}: </span>
      <span className="absolute inset-y-0 left-0 right-20">
        <span
          aria-hidden="true"
          className={`absolute inset-y-0.5 ${gap.median < 0 ? "rounded-l-sm" : "rounded-r-sm"} ${credit ? "bg-loss" : "bg-ink/50"} group-hover:opacity-80`}
          style={{ left: `${pos(Math.min(0, gap.median))}%`, width: `${pos(end) - pos(Math.min(0, gap.median))}%` }}
        />
        <span aria-hidden="true" className="absolute -inset-y-0.5 w-0.5 bg-ink" style={{ left: `${pos(0)}%` }} />
        <span className="num absolute top-1/2 -translate-y-1/2 pl-2 text-sm font-semibold whitespace-nowrap" style={{ left: `${pos(end)}%` }}>{signed(gap.median)}</span>
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute bottom-full left-0 z-10 hidden rounded-sm bg-ink px-2 py-1 text-xs font-medium text-paper group-hover:block">{tip}</span>
    </li>
  );
}

/** "What the data shows" on /research. Every number comes from data/study/findings.json (scripts/research-findings.ts). */
export function FindingsSection({ lang }: { lang: "en" | "es" }) {
  const t = FINDINGS_WORDS[lang];
  return (
    <section id="findings" aria-labelledby="findings-h" className="efl-rule mt-12 scroll-mt-6 pt-6">
      <h2 id="findings-h" className="display text-3xl">{t.h}</h2>
      {t.points(f).map((p) => <p key={p.slice(0, 24)} className="mt-3 max-w-prose">{p}</p>)}

      <figure aria-labelledby="findings-chart" className="efl mt-8 p-4 sm:p-6">
        <figcaption>
          <p id="findings-chart" className="text-xl font-extrabold">{t.chartH}</p>
          <p className="mt-1 text-sm text-ink-2">{t.chartSub}</p>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
            <span className="flex items-center gap-2"><span aria-hidden="true" className="size-3 bg-loss" />{t.credit}</span>
            <span className="flex items-center gap-2"><span aria-hidden="true" className="size-3 bg-ink/50" />{t.other}</span>
          </p>
        </figcaption>
        <div className="mt-6 grid gap-8 sm:grid-cols-2">
          {AREA_KEYS.map((a) => (
            <div key={a}>
              <p className="font-extrabold">{AREAS[a].city}</p>
              {YEAR_KWH.map((k) => {
                const s = f.areas[a].sizes[`${k}`];
                const tip = (g: Gap) => t.tip(g.plans, signed(g.min), signed(g.max));
                return (
                  <div key={k} className="mt-3">
                    <p className="text-sm"><span className="font-semibold">{t.size[k]}</span> <span className="text-ink-2">{t.perMonth(k)}</span></p>
                    <ul className="mt-1">
                      <Bar name={t.credit} gap={s.gapCredit} credit tip={tip(s.gapCredit)} />
                      <Bar name={t.other} gap={s.gapOther} credit={false} tip={tip(s.gapOther)} />
                    </ul>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </figure>

      <details className="mt-4">
        <summary className="cursor-pointer py-1 font-semibold">{t.tableH}</summary>
        <div className="grid gap-6">
          {AREA_KEYS.map((a) => (
            <div key={a} className="overflow-x-auto" tabIndex={0} role="region" aria-label={AREAS[a].city}>
              <table className="mt-3 w-full min-w-[44rem] text-left text-sm">
                <caption className="pb-1 text-left font-extrabold">{AREAS[a].city}</caption>
                <thead>
                  <tr>{[...t.cols(f.areas[a].sizes[`${YEAR_KWH[0]}`].gapCredit.plans, f.areas[a].sizes[`${YEAR_KWH[0]}`].gapOther.plans), t.movedCol(f.movePlaces)].map((c) => <th key={c} scope="col" className="px-2 py-1 align-bottom">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {YEAR_KWH.map((k, i) => {
                    const s = f.areas[a].sizes[`${k}`];
                    return (
                      <tr key={k} className={i % 2 ? "" : "bg-tint"}>
                        <th scope="row" className="px-2 py-2 align-top font-semibold">{t.perMonth(k)}</th>
                        {[s.gap.median, s.gap.p90].map((v, j) => <td key={j} className="num px-2 py-2 align-top">{signed(v)}</td>)}
                        {[s.gapCredit, s.gapOther].map((g, j) => (
                          <td key={j} className="px-2 py-2 align-top"><span className="num font-semibold">{signed(g.median)}</span> <span className="block text-ink-2">{t.range(signed(g.min), signed(g.max))}</span></td>
                        ))}
                        <td className="px-2 py-2 align-top"><span className="num font-semibold">{t.movedCell(s.moved, f.areas[a].ranked)}</span> <span className="block text-ink-2">{t.movedMid(s.movedMidRank)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </details>

      {([[t.howH, t.how], [t.careH, t.care(f)]] as const).map(([h, items]) => (
        <div key={h}>
          <h3 className="mt-8 text-xl font-extrabold">{h}</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5">{items.map((p) => <li key={p.slice(0, 24)} className="max-w-prose pl-1">{p}</li>)}</ul>
        </div>
      ))}
      <h3 className="mt-8 text-xl font-extrabold">{t.askH}</h3>
      <ol className="mt-2 list-decimal space-y-2 pl-5">{t.ask.map((p) => <li key={p.slice(0, 24)} className="max-w-prose pl-1">{p}</li>)}</ol>
    </section>
  );
}
