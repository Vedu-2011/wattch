import type { Metadata } from "next";
import { connection } from "next/server";
import { cardUrl, pageMeta } from "@/lib/alternates";
import Link from "next/link";
import { Kapi } from "@/components/Kapi";
import { asLang } from "@/lib/i18n";
import { dayText, endDateProblem, parseDay, reminderDay } from "@/lib/ics";
import { knownPlanName } from "@/lib/plans/data";
import { REMIND_WORDS } from "@/lib/remindWords";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const T = REMIND_WORDS;

export async function generateMetadata({ searchParams }: PageProps<"/remind">): Promise<Metadata> {
  const sp = (await searchParams) as SP;
  const t = T[asLang(one(sp.lang))];
  return pageMeta("/remind", sp, { title: t.title, description: t.desc, card: cardUrl(sp) });
}
/** Reads ?end= from the URL, so it renders per request. */
export const instant = false;

export default async function Remind({ searchParams }: PageProps<"/remind">) {
  const sp = (await searchParams) as SP;
  const lang = asLang(one(sp.lang));
  const t = T[lang];
  const raw = one(sp.end);
  const plan = knownPlanName(one(sp.plan)) ?? "";
  const end = parseDay(raw);
  await connection(); // today's date is read per visit, never saved into the page
  const problem = raw ? endDateProblem(end, new Date(), lang) : null;
  const ok = raw && end && !problem;
  const file = `/api/remind?end=${end ? raw : ""}${plan ? `&plan=${encodeURIComponent(plan)}` : ""}${lang === "es" ? "&lang=es" : ""}`;
  return (
    <div lang={lang} className="mx-auto max-w-2xl px-5 pt-8">
      <div className="flex items-end gap-3">
        <Kapi pose="thinking" className="h-16 w-16 shrink-0" />
        <h1 className="display text-3xl font-extrabold leading-tight sm:text-4xl">{t.h1}</h1>
      </div>
      <p className="mt-4 text-lg text-ink-2">{t.intro}</p>

      <form action="/remind" method="get" className="mt-6 rounded-3xl bg-paper p-5 shadow-[var(--shadow-label)] sm:p-6">
        <label htmlFor="end" className="block text-base font-semibold">{t.q}</label>
        <p className="mt-1 text-sm text-ink-2">{t.hint}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input id="end" name="end" type="date" required defaultValue={end ? raw : ""}
            className="num min-w-0 flex-1 rounded-2xl bg-tint px-4 py-3 text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ink" />
          {plan && <input type="hidden" name="plan" value={plan} />}
          {lang === "es" && <input type="hidden" name="lang" value="es" />}
          <button className="rounded-2xl bg-marker px-5 py-3 text-base font-bold text-ink shadow-[var(--shadow-rule)] hover:brightness-95">{t.go}</button>
        </div>
        {problem && <p role="alert" className="mt-3 text-sm font-medium text-loss">{problem}</p>}
      </form>

      {ok && (
        <section className="pop mt-6 rounded-3xl bg-ink p-5 text-paper shadow-[var(--shadow-label)] sm:p-6">
          <p className="text-sm font-semibold text-marker">{t.ends(plan, dayText(end, lang))}</p>
          <p className="display mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">{t.when(dayText(reminderDay(end, new Date()), lang, false))}</p>
          <p className="mt-2 text-paper/80">{t.how}</p>
          <a href={file} download className="mt-4 inline-block rounded-sm bg-marker px-5 py-2.5 font-bold text-ink">{t.add}</a>
        </section>
      )}

      <p className="mt-6 text-sm text-ink-2">
        {t.more} <Link href={t.home} className="font-semibold underline underline-offset-4">{t.start}</Link>.
      </p>
    </div>
  );
}
