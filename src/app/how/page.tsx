import type { Metadata } from "next";
import { cardUrl, langPair, shareMeta } from "@/lib/alternates";
import { ExpertNotes } from "@/components/ExpertNotes";
import { AccuracyBox } from "@/components/AccuracyBox";
import { Kapi } from "@/components/Kapi";
import { EXPERTS } from "@/lib/experts";
import { DefaultPageNote } from "./DefaultPageNote";
import { FixedFeeNote } from "./FixedFeeNote";
import { Pipeline } from "@/components/Pipeline";
import { UnrankedList } from "@/components/UnrankedList";
import { countBoth, countLine } from "@/lib/countWords";
import { HOW_WORDS } from "@/lib/howWords";
import { asLang } from "@/lib/i18n";
import { LABEL_SUMMARY } from "@/lib/labelWords";
import { areaInfo, labelCounts, pipelineCounts, unrankedPlans } from "@/lib/plans/data";
import { AREAS } from "@/lib/plans/ptc";

/** "claude-haiku-5-5" → "Claude Haiku" */
const niceModel = (m: string) => m.split("-").filter((w) => !/^\d/.test(w)).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ searchParams }: PageProps<"/how">): Promise<Metadata> {
  const sp = await searchParams;
  const t = HOW_WORDS[asLang(one(sp.lang))];
  const lang = asLang(one(sp.lang));
  return { title: t.title, description: `${t.desc} ${countBoth(labelCounts("houston"), labelCounts("dallas"), lang)}`, alternates: langPair("/how", sp), ...shareMeta(cardUrl(sp)) };
}
/** Reads ?lang= from the URL, so it renders per request. */
export const instant = false;

export default async function How({ searchParams }: PageProps<"/how">) {
  const lang = asLang(one((await searchParams).lang));
  const t = HOW_WORDS[lang];
  const areas = ["houston", "dallas"] as const;
  return (
    <div lang={lang} className="mx-auto max-w-3xl px-5 pt-8">
      <h1 className="display text-4xl sm:text-6xl">{t.h1}</h1>
      <p className="mt-2 text-lg text-ink-2">{t.motto}</p>
      <div className="mt-6 space-y-4">
        {areas.map((a) => (
          <Pipeline key={a} c={pipelineCounts(a)} city={AREAS[a].city} model={niceModel(areaInfo(a).model)} lang={lang} />
        ))}
      </div>
      <ol className="efl-bar-10 mt-10">
        {t.steps.map((s, i) => (
          <li key={s.t} className={`flex gap-4 py-5 ${i ? "efl-rule" : ""}`}>
                        <div><h2 className="display text-xl">{s.t}</h2><p className="mt-1 max-w-prose text-ink-2">{s.d}</p></div>
          </li>
        ))}
      </ol>
      <p id="label-summary" className="mt-6 max-w-prose rounded-2xl bg-marker-2 px-4 py-3 font-medium">{LABEL_SUMMARY[lang]}</p>
      <div className="mt-8 flex items-center gap-4 rounded-3xl bg-ok-2 p-5">
        <Kapi reading className="h-14 w-14 shrink-0" />
        <div className="space-y-1">
          {areas.map((a) => {
            const i = areaInfo(a);
            const when = new Date(i.builtAt).toLocaleString(lang === "es" ? "es-US" : "en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Chicago" }) + " CT";
            return <p key={a}>{t.last(AREAS[a].city, when, countLine(labelCounts(a), AREAS[a].city, lang))}</p>;
          })}
          <p>{t.reader(areaInfo("houston").model)}</p>
        </div>
      </div>
      <AccuracyBox lang={lang} />
      <DefaultPageNote lang={lang} />
      <FixedFeeNote lang={lang} />
      <section id="not-verified" aria-labelledby="not-verified-h" className="mt-12 scroll-mt-6">
        <h2 id="not-verified-h" className="display text-3xl">{t.unrankedH}</h2>
        <p className="mt-2 max-w-prose text-ink-2">{t.unrankedIntro}</p>
        <div className="mt-6 space-y-8">
          {areas.map((a) => (
            <UnrankedList key={a} id={`not-verified-${a}`} city={AREAS[a].city} plans={unrankedPlans(a)} lang={lang} />
          ))}
        </div>
      </section>
      <p className="mt-10">
        <a className="font-semibold underline decoration-marker decoration-2 underline-offset-4 hover:bg-marker-2" href={lang === "es" ? "/es/research" : "/research"}>{t.dataLink} →</a>
      </p>
      <ExpertNotes experts={EXPERTS} lang={lang} />
    </div>
  );
}
