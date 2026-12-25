import type { Metadata } from "next";
import { cardUrl, pageMeta } from "@/lib/alternates";
import { asLang } from "@/lib/i18n";
import { dayText, parseDay } from "@/lib/ics";
import { PRIVACY_CONTACT, PRIVACY_UPDATED, PRIVACY_WORDS, VERCEL_PRIVACY } from "@/lib/privacyWords";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const link = "font-semibold underline decoration-marker decoration-2 underline-offset-4";

export async function generateMetadata({ searchParams }: PageProps<"/privacy">): Promise<Metadata> {
  const sp = await searchParams;
  const t = PRIVACY_WORDS[asLang(one(sp.lang))];
  return pageMeta("/privacy", sp, { title: t.title, description: t.desc, card: cardUrl(sp) });
}
/** Reads ?lang= from the URL, so it renders per request. */
export const instant = false;

/** What the site and the extension learn about a visitor, where it goes and how long it stays. */
export default async function Privacy({ searchParams }: PageProps<"/privacy">) {
  const lang = asLang(one((await searchParams).lang));
  const t = PRIVACY_WORDS[lang];
  const updated = parseDay(PRIVACY_UPDATED);
  return (
    <div lang={lang} className="mx-auto max-w-3xl px-5 pt-8">
      <h1 className="display text-4xl font-extrabold">{t.h1}</h1>
      <p className="mt-3 text-lg">{t.lead}</p>
      {updated && <p className="mt-2 text-sm text-ink-2">{t.updated(dayText(updated, lang))}</p>}
      {t.sections.map((s) => (
        <section key={s.id} id={s.id} className="mt-8">
          <h2 className="display text-xl font-extrabold">{s.title}</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {s.points.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </section>
      ))}
      <section id="ask" className="mt-8">
        <h2 className="display text-xl font-extrabold">{t.askTitle}</h2>
        {t.ask.map((p) => <p key={p} className="mt-2">{p}</p>)}
        <p className="mt-2"><a className={link} href={VERCEL_PRIVACY} target="_blank" rel="noreferrer">{t.vercelLink}</a></p>
        <p className="mt-4">{t.contactLead} <a className={link} href={PRIVACY_CONTACT} target="_blank" rel="noreferrer">{t.contact}</a>. {t.contactNote}</p>
      </section>
    </div>
  );
}
