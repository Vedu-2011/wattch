"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Lang } from "@/lib/i18n";
import type { PlanPricing } from "@/lib/plans/schema";
import { type KitPlan, clipText, kitIcs } from "@/lib/switchKit";
import { SWITCH_WORDS } from "@/lib/switchWords";

/** Saves the kit's .ics through a temporary link (works inside the click, so no download prompt is blocked). */
function saveIcs(o: { plan: KitPlan; pricing: PlanPricing; lang: Lang; eflUrl?: string }): void {
  const { ics, filename } = kitIcs({ ...o, now: new Date(), siteUrl: `${window.location.origin}/plan/${o.plan.id}` });
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * The result page's "Switch for me": in one click it opens the provider's own sign-up page for this plan,
 * copies the plan name + ID, saves a "shop again" reminder, then shows the printable checklist.
 * Nothing is sent or signed: the person presses submit on the provider's page.
 */
export function SwitchButton({ plan, pricing, signup, eflUrl, qs, lang = "en", className = "" }: { plan: KitPlan; pricing: PlanPricing; signup: string; eflUrl?: string; qs: string; lang?: Lang; className?: string }) {
  const router = useRouter();
  const t = SWITCH_WORDS[lang];
  const go = () => {
    // start the copy while this tab still has focus, then open the tab (still inside the click, so it isn't blocked)
    const copying = copy(clipText(plan, lang));
    window.open(signup, "_blank", "noopener,noreferrer");
    saveIcs({ plan, pricing, lang, eflUrl });
    void copying.then((ok) => router.push(`/switch/${encodeURIComponent(plan.id)}?${qs}&kit=1&copied=${ok ? 1 : 0}`));
  };
  return (
    <button type="button" onClick={go} data-signup={signup} className={className}>
      {t.button}
    </button>
  );
}

/** The sheet's own buttons, for when the new tab was blocked or the person wants the reminder again. */
export function KitActions({ plan, pricing, signup, eflUrl, lang = "en" }: { plan: KitPlan; pricing: PlanPricing; signup: string; eflUrl?: string; lang?: Lang }) {
  const t = SWITCH_WORDS[lang];
  const [copied, setCopied] = useState<null | boolean>(null);
  const btn = "rounded-sm px-4 py-2.5 text-sm font-bold";
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <a href={signup} target="_blank" rel="noopener noreferrer" className={`${btn} bg-marker text-ink`}>{t.open(plan.provider)}</a>
      <button type="button" className={`${btn} bg-tint hover:bg-marker-2`} onClick={async () => setCopied(await copy(clipText(plan, lang)))}>
        {copied ? t.copied : t.copy}
      </button>
      <button type="button" className={`${btn} bg-tint hover:bg-marker-2`} onClick={() => saveIcs({ plan, pricing, lang, eflUrl })}>{t.ics}</button>
      <span role="status" className="text-sm text-ink-2">{copied === false ? t.copyFail : ""}</span>
    </div>
  );
}
