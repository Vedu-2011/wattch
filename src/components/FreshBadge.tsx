"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fresh } from "@/components/Fresh";
import { useUiLang } from "@/components/SiteChrome";
import { countLine, countShort, type LabelCounts } from "@/lib/countWords";

export type BadgeCounts = LabelCounts & { city: string; builtAt: string };

/** "157 of 172 checked · read Dec 22" (the short form of src/lib/countWords.ts) — counts follow ?area=, words follow the page's language. */
export function FreshBadge({ counts }: { counts: { houston: BadgeCounts; dallas: BadgeCounts } }) {
  const area = useSearchParams().get("area") === "dallas" ? "dallas" : "houston";
  return <Badge c={counts[area]} lang={useUiLang()} />;
}

/** Same badge without reading the URL (the fallback while the page streams, and for static pages). */
export function Badge({ c, lang = "en" }: { c: BadgeCounts; lang?: "en" | "es" }) {
  const es = lang === "es";
  return (
    <Link href="/how" lang={lang} title={countLine(c, c.city, lang)} className="inline-flex max-w-full items-center gap-2 px-1 py-1 text-xs font-medium text-ink underline-offset-4 hover:underline max-[359px]:min-h-10">
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 bg-ok" />
      {/* one line, cut with … — except on the smallest phones, where it wraps so "read 3 hours ago" isn't lost */}
      <span className="truncate max-[359px]:whitespace-normal">
        {countShort(c, lang).split(/(\d[\d,]*)/).map((part, i) => (i % 2 ? <span key={i} className="num">{part}</span> : part))} ·{" "}
        <Fresh at={c.builtAt} prefix={es ? "leídas" : "read"} lang={lang} dateOnly />
      </span>
    </Link>
  );
}
