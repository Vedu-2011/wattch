import { CHECK_TOLERANCE } from "@/lib/bill";
import { areaInfo, labelCounts, pipelineCounts } from "@/lib/plans/data";
import { AREAS, type Area } from "@/lib/plans/ptc";
import { CODEBOOK, COLUMNS, DATASET } from "@/lib/research";
import { RESEARCH_WORDS } from "@/lib/researchWords";
import { FindingsSection } from "./FindingsSection";

/** "claude-haiku-5-5" → "Claude Haiku" */
const niceModel = (m: string) => m.split("-").filter((w) => !/^\d/.test(w)).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const AREA_KEYS = ["houston", "dallas"] as const satisfies readonly Area[];
const link = "underline decoration-marker decoration-2 underline-offset-4 hover:bg-marker-2";

function areaStats(a: Area) {
  const c = labelCounts(a);
  return { city: AREAS[a].city, total: c.total, verified: c.verified, notVerified: c.total - c.verified, ranked: pipelineCounts(a).ranked };
}

/** /research in one language. Every count is read from the data files at build time. */
export function ResearchView({ lang }: { lang: "en" | "es" }) {
  const t = RESEARCH_WORDS[lang];
  const stats = AREA_KEYS.map(areaStats);
  const total = stats.reduce((s, a) => s + a.total, 0);
  const howHref = lang === "es" ? "/how?lang=es" : "/how";
  const downloads = [
    { key: "houston", href: DATASET.files.houston, label: t.files.houston, note: `${t.rows(stats[0].total)} · ${t.columnsCount(COLUMNS.length)}` },
    { key: "dallas", href: DATASET.files.dallas, label: t.files.dallas, note: `${t.rows(stats[1].total)} · ${t.columnsCount(COLUMNS.length)}` },
    { key: "codebook", href: DATASET.files.codebook, label: t.files.codebook, note: t.rows(CODEBOOK.length) },
  ] as const;

  return (
    <div lang={lang} className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <h1 className="display text-4xl sm:text-6xl">{t.h1}</h1>
      <p className="mt-2 max-w-prose text-lg text-ink-2">{t.intro(total)}</p>

      <nav aria-label={t.tocLabel} className="mt-6">
        <ul className="flex flex-wrap gap-2">
          {t.toc.map(([id, label]) => (
            <li key={id}><a className="inline-block rounded-sm bg-tint px-3 py-1.5 text-sm font-semibold hover:bg-marker-2" href={`#${id}`}>{label}</a></li>
          ))}
        </ul>
      </nav>

      <section id="what" aria-labelledby="what-h" className="efl-bar-10 mt-10 scroll-mt-6 pt-6">
        <h2 id="what-h" className="display text-3xl">{t.whatH}</h2>
        {t.what.map((p) => <p key={p.slice(0, 24)} className="mt-3 max-w-prose">{p}</p>)}
        <ul className="mt-4 space-y-2">
          {stats.map((a) => <li key={a.city} className="rounded-2xl bg-ok-2 px-4 py-3 font-semibold">{t.areaLine(a)}</li>)}
        </ul>
      </section>

      <FindingsSection lang={lang} />

      <section id="download" aria-labelledby="download-h" className="efl-rule mt-12 scroll-mt-6 pt-6">
        <h2 id="download-h" className="display text-3xl">{t.downloadH}</h2>
        <p className="mt-2 max-w-prose text-ink-2">{t.downloadIntro}</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {downloads.map((d) => (
            <li key={d.key}>
              <a href={d.href} download className="flex h-full flex-col rounded-2xl bg-marker px-4 py-3 font-bold text-ink hover:bg-marker-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                <span>↓ {d.label}</span>
                <span className="mt-1 text-sm font-medium">CSV · {d.note}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section id="codebook" aria-labelledby="codebook-h" className="efl-rule mt-12 scroll-mt-6 pt-6">
        <h2 id="codebook-h" className="display text-3xl">{t.codebookH}</h2>
        <p className="mt-2 text-ink-2">{t.codebookIntro}</p>
        <table className="mt-4 w-full border-separate border-spacing-y-1 text-left text-sm">
          <thead>
            <tr><th scope="col" className="px-3 pb-1 align-bottom">{t.colHead}</th><th scope="col" className="px-3 pb-1 align-bottom">{t.meaningHead}</th></tr>
          </thead>
          <tbody>
            {CODEBOOK.map((c, i) => (
              <tr key={c.column} className={i % 2 ? "" : "bg-tint"}>
                <th scope="row" className="w-[42%] rounded-l-xl px-3 py-2 align-top font-normal">
                  <code lang="en" className="font-mono font-semibold break-all">{c.column}</code>
                  <span className="mt-1 block text-xs text-ink-2">{t.unitLabel}: <span lang="en">{c.unit}</span></span>
                  <span className="block text-xs text-ink-2">{t.sourceLabel}: {t.sources[c.source]}</span>
                </th>
                <td className="rounded-r-xl px-3 py-2 align-top">{c[lang]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="method" aria-labelledby="method-h" className="efl-rule mt-12 scroll-mt-6 pt-6">
        <h2 id="method-h" className="display text-3xl">{t.methodH}</h2>
        <ol className="mt-3 list-decimal space-y-3 pl-5">
          {t.method(CHECK_TOLERANCE, niceModel(areaInfo("houston").model)).map((p) => <li key={p.slice(0, 24)} className="max-w-prose pl-1">{p}</li>)}
        </ol>
        <p className="mt-4"><a className={link} href={howHref}>{t.howLink}</a></p>
      </section>

      <section id="limits" aria-labelledby="limits-h" className="efl-rule mt-12 scroll-mt-6 pt-6">
        <h2 id="limits-h" className="display text-3xl">{t.limitsH}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {t.limits(stats[0].notVerified, stats[1].notVerified).map((p) => <li key={p.slice(0, 24)} className="max-w-prose pl-1">{p}</li>)}
        </ul>
      </section>

      <section id="cite" aria-labelledby="cite-h" className="efl-rule mt-12 scroll-mt-6 pt-6">
        <h2 id="cite-h" className="display text-3xl">{t.citeH}</h2>
        <p className="mt-2">{t.citeIntro}</p>
        <p lang="en" className="mt-3 rounded-2xl bg-tint p-4 font-mono text-sm break-words select-all">{DATASET.citation}</p>
        <p className="mt-4 max-w-prose">
          {t.license} <a className={link} href={DATASET.license.url} target="_blank" rel="noreferrer">{DATASET.license.name}</a>{t.licenseTail}
        </p>
        <p className="mt-4 max-w-prose rounded-2xl bg-ok-2 p-4 font-semibold">
          {t.contact} <a className={link} href={DATASET.repo} target="_blank" rel="noreferrer">{t.repo}</a>
        </p>
      </section>
    </div>
  );
}
