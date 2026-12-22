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
            <li key={p.id} className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5 ${i ? "efl-rule" : ""}`}>
              <span>
                <Link href={`/plan/${p.id}${q}`} className="font-bold underline-offset-4 hover:underline">{p.planName}</Link>{" "}
                <span className="text-sm font-semibold text-ink-2">· {providerTitle(p.provider)}</span>
              </span>
              <span className={`text-sm ${p.reason === "mismatch" ? "font-semibold text-loss" : "text-ink-2"}`}>
                {p.reason === "unread" ? t.reasonUnread : t.reasonMismatch(p.off?.cents ?? 0, p.off?.kwh ?? 0)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
