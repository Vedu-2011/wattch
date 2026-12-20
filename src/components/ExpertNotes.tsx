import { type Expert, whoSaid } from "@/lib/experts";
import type { Lang } from "@/lib/i18n";

const WORDS = {
  en: { title: "What experts told me, and what I changed", changed: "What I changed:" },
  es: { title: "Lo que me dijeron los expertos y lo que cambié", changed: "Lo que cambié:" },
} as const;

/**
 * The expert section on /how. Shows nothing at all until someone has really replied.
 * Without written permission to quote, their words are shown as a summary (no quote marks) and only their role + org.
 */
export function ExpertNotes({ experts, lang }: { experts: Expert[]; lang: Lang }) {
  if (!experts.length) return null;
  const t = WORDS[lang];
  return (
    <section aria-labelledby="experts-title" className="efl-bar-10 mt-12 pt-4">
      <h2 id="experts-title" className="display text-2xl sm:text-3xl">{t.title}</h2>
      <ul className="mt-4">
        {experts.map((e, i) => (
          <li key={`${e.date}-${i}`} className={`py-4 ${i ? "efl-rule" : ""}`}>
            {e.quoteOk
              ? <blockquote className="serif text-lg leading-snug">“{e.said}”</blockquote>
              : <p className="serif text-lg leading-snug">{e.said}</p>}
            <p className="mt-1 text-sm font-semibold">
              {whoSaid(e)} · <time dateTime={e.date} className="num font-normal">{e.date}</time>
            </p>
            <p className="mt-2"><b>{t.changed}</b> {e.whatIChanged}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
