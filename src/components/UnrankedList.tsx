/** /how: every plan Wattch left out of the ranking, and why. Names, reasons and gaps all come from the data files. */
import Link from "next/link";
import { HOW_WORDS } from "@/lib/howWords";
import type { Lang } from "@/lib/i18n";
import { providerTitle } from "@/lib/names";
import type { UnrankedPlan } from "@/lib/plans/data";

export function UnrankedList({ id, city, plans, lang }: { id: string; city: string; plans: UnrankedPlan[]; lang: Lang }) {
  const t = HOW_WORDS[lang];
  const q = lang === "es" ? "?lang=es" : "";
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6">
      <h3 id={`${id}-h`} className="display text-xl">{t.unrankedFor(city, plans.length)}</h3>
      {plans.length === 0 ? (
        <p className="mt-2 text-ink-2">{t.unrankedNone}</p>
      ) : (
        <ul className="mt-2 border-t-[3px] border-ink">
          {plans.map((p, i) => (
            <li key={p.id} className={`py-2.5 ${i ? "efl-rule" : ""}`}>
              <span className="block">
                <Link href={`/plan/${p.id}${q}`} className="underline-offset-4 hover:underline">
                  <b>{p.planName}</b> <span className="text-sm font-semibold text-ink-2">· {providerTitle(p.provider)}</span>
                  <span className="sr-only"> · {city}</span>
                </Link>
              </span>
              <span className={`mt-0.5 block text-sm ${p.reason === "mismatch" ? "font-semibold text-loss" : "text-ink-2"}`}>
                {p.reason === "unread" ? t.reasonUnread : t.reasonMismatch(p.off?.cents ?? 0, p.off?.kwh ?? 0)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
