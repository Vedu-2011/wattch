import Link from "next/link";
import { type Expert, whoSaid } from "@/lib/experts";
import type { Lang } from "@/lib/i18n";

const WORDS = {
  en: { title: "What experts told me, and what I changed", changed: "What I changed", wrote: "Wrote to me on", translation: "" },
  es: { title: "Lo que me dijeron los expertos y lo que cambié", changed: "Lo que cambié", wrote: "Me escribió el", translation: "Traducción mía:" },
} as const;

/** 2026-12-20 → "Dec 20, 2026" / "20 dic 2026" */
const niceDate = (d: string, lang: Lang) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { dateStyle: "medium", timeZone: "UTC" });

/** A site link in the page's language: /wall#meter → /wall?lang=es#meter on the Spanish page. */
export function langHref(href: string, lang: Lang): string {
  if (lang !== "es") return href;
  const [path, hash] = href.split("#");
  const q = path.includes("?") ? "&lang=es" : "?lang=es";
  return `${path}${q}${hash ? `#${hash}` : ""}`;
}

/**
 * The expert section on /how. Shows nothing at all until someone has really replied.
 * With written permission: their name and exact words (English, as they wrote them); the Spanish page adds my
 * translation under each, marked as mine. Without permission: a summary in my words and only their role + org.
 */
export function ExpertNotes({ experts, lang }: { experts: Expert[]; lang: Lang }) {
  if (!experts.length) return null;
  const t = WORDS[lang];
  return (
    <section id="experts" aria-labelledby="experts-title" className="efl-bar-10 mt-12 scroll-mt-6 pt-4">
      <h2 id="experts-title" className="display text-2xl sm:text-3xl">{t.title}</h2>
      <ul className="mt-4">
        {experts.map((e, i) => (
          <li key={`${e.date}-${i}`} className={`py-4 ${i ? "efl-rule" : ""}`}>
            <p className="text-base font-semibold">
              {whoSaid(e, lang)} · <span className="font-normal text-ink-2">{t.wrote} <time dateTime={e.date}>{niceDate(e.date, lang)}</time></span>
            </p>
            <div className="mt-3 space-y-4">
              {e.said.map((s, k) => (
                <div key={k}>
                  {e.quoteOk
                    ? <blockquote lang="en" className="serif max-w-prose border-l-4 border-marker pl-4 text-lg leading-snug">“{s}”</blockquote>
                    : <p className="serif max-w-prose text-lg leading-snug">{lang === "es" ? e.saidEs[k] : s}</p>}
                  {e.quoteOk && lang === "es" && <p className="mt-1 max-w-prose pl-5 text-sm text-ink-2"><i>{t.translation}</i> {e.saidEs[k]}</p>}
                </div>
              ))}
            </div>
            <h3 className="mt-5 font-bold">{t.changed}</h3>
            <ul className="mt-2 space-y-2">
              {e.changes.map((c, k) => (
                <li key={k} className="max-w-prose rounded-2xl bg-ok-2 px-4 py-3">
                  {lang === "es" ? c.es : c.en}
                  {c.link && <> <Link href={langHref(c.link.href, lang)} className="font-semibold underline underline-offset-4">{lang === "es" ? c.link.es : c.link.en}</Link></>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
