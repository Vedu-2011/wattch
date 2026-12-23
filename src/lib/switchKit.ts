import { dayText, reminderIcs } from "@/lib/ics";
import type { Lang } from "@/lib/i18n";
import type { PlanPricing } from "@/lib/plans/schema";

/**
 * "Switch for me": everything a person needs to sign up for their cheapest plan themselves.
 * Plain code only. Wattch never sends or signs anything; it opens the provider's own page and hands over a checklist.
 */
export const PTC_HOME = "https://www.powertochoose.org/";

export type KitPlan = { id: string; provider: string; planName: string };

/**
 * The provider's sign-up page for this plan: the enroll link from Power to Choose (upgraded to https when the row
 * says http), else the provider's website, else Power to Choose itself. Always an https URL.
 */
export function signupUrl(meta: { enrollUrl?: string | null; website?: string | null }): string {
  for (const raw of [meta.enrollUrl, meta.website]) {
    const v = (raw ?? "").trim();
    if (!v) continue;
    const withScheme = /^https?:\/\//i.test(v) ? v.replace(/^http:\/\//i, "https://") : `https://${v}`;
    try {
      const u = new URL(withScheme);
      if (u.protocol === "https:" && u.hostname.includes(".")) return u.toString();
    } catch { /* not a URL: try the next one */ }
  }
  return PTC_HOME;
}

/** What goes on the clipboard, so the person can paste or match it on the sign-up page. */
export const clipText = (p: KitPlan, lang: Lang = "en") =>
  lang === "es"
    ? `${p.planName} — ${p.provider} — ID del plan en Power to Choose: ${p.id}`
    : `${p.planName} — ${p.provider} — Power to Choose plan ID: ${p.id}`;

/** Today's calendar date in Texas (Central time), whatever the server's or browser's own time zone. */
function texasDay(now: Date): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((x) => x.type === t)?.value);
  return { y: get("year"), m: get("month") - 1, d: get("day") };
}

/** The day a contract signed `now` (in Texas) would end: `months` calendar months later (clamped to the month's last day). */
export function contractEnd(now: Date, months: number): Date {
  const t = texasDay(now);
  const y = t.y, m = t.m + Math.max(1, Math.round(months)), d = t.d;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last)));
}

/** The date the kit's reminder counts back 30 days from. A month-to-month plan never ends, so its nudge lands about a month from now. */
export const reminderEnd = (now: Date, months: number) => contractEnd(now, months <= 0 ? 2 : months);

const usd = (n: number) => `$${Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2)}`;
const kwh = (n: number) => `${n.toLocaleString("en-US")} kWh`;

/** The early-cancel fee, in the label's own terms. */
export function feeLine(p: PlanPricing, lang: Lang = "en"): string {
  const f = p.earlyTerminationFee;
  if (lang === "es") {
    if (f.dollars <= 0) return "Sin cargo por cancelar antes de tiempo.";
    return f.perMonthRemaining ? `Cancelar antes cuesta ${usd(f.dollars)} por cada mes que falte del contrato.` : `Cancelar antes cuesta ${usd(f.dollars)}.`;
  }
  if (f.dollars <= 0) return "No early-cancel fee.";
  return f.perMonthRemaining ? `Leaving early costs ${usd(f.dollars)} for each month left on the contract.` : `Leaving early costs ${usd(f.dollars)}.`;
}

/**
 * The usage traps on this label, one plain line each. Every number comes from the parsed label.
 * Never empty: a plan with no traps says so.
 */
export function trapLines(p: PlanPricing, lang: Lang = "en"): string[] {
  const es = lang === "es";
  const out: string[] = [];
  for (const c of p.credits.filter((x) => !x.conditional && x.minKwh > 0)) {
    const range = c.maxKwh !== null ? (es ? `entre ${kwh(c.minKwh)} y ${kwh(c.maxKwh)}` : `between ${kwh(c.minKwh)} and ${kwh(c.maxKwh)}`) : (es ? `${kwh(c.minKwh)} o más` : `${kwh(c.minKwh)} or more`);
    out.push(es
      ? `Su crédito de ${usd(c.dollars)} solo llega en los meses en que usas ${range}. Si no, la factura sube ${usd(c.dollars)}.`
      : `Its ${usd(c.dollars)} bill credit only comes in months you use ${range}. Miss it and that bill is ${usd(c.dollars)} higher.`);
  }
  for (const f of p.usageFees.filter((x) => x.dollars > 0)) {
    out.push(es ? `Cobra ${usd(f.dollars)} en cualquier mes en que uses menos de ${kwh(f.belowKwh)}.` : `It charges ${usd(f.dollars)} in any month you use under ${kwh(f.belowKwh)}.`);
  }
  for (const c of p.credits.filter((x) => x.conditional)) {
    out.push(es
      ? `Su descuento de ${usd(c.dollars)} (“${c.label}”) pide algo extra, como pago automático. Sin eso pagas ${usd(c.dollars)} más al mes.`
      : `Its ${usd(c.dollars)} discount ("${c.label}") needs something extra, like autopay. Without it you pay ${usd(c.dollars)} more a month.`);
  }
  const tiers = [...p.energyTiers].sort((a, b) => a.fromKwh - b.fromKwh);
  for (let i = 1; i < tiers.length; i++) {
    if (tiers[i].cents <= tiers[i - 1].cents) continue;
    out.push(es
      ? `La luz después de ${kwh(tiers[i].fromKwh)} cuesta ${tiers[i].cents.toFixed(1)}¢ en vez de ${tiers[i - 1].cents.toFixed(1)}¢.`
      : `Power past ${kwh(tiers[i].fromKwh)} costs ${tiers[i].cents.toFixed(1)}¢ instead of ${tiers[i - 1].cents.toFixed(1)}¢.`);
  }
  if (p.touPeriods.length) {
    const cheap = [...p.touPeriods].sort((a, b) => a.cents - b.cents)[0];
    out.push(es
      ? `Su precio supone que usas ${Math.round(cheap.share * 100)}% de tu luz en su horario barato (“${cheap.label}”). Si usas menos ahí, pagas más.`
      : `Its price assumes ${Math.round(cheap.share * 100)}% of your power is used in its cheap hours ("${cheap.label}"). Use less then and you pay more.`);
  }
  for (const f of p.amortizedFees) {
    out.push(es ? `Un cargo único de ${usd(f.dollars)} (“${f.label}”) se reparte en ${f.months} meses.` : `A one-time ${usd(f.dollars)} fee ("${f.label}") is spread over ${f.months} months.`);
  }
  if (!out.length) out.push(es ? "Sin trampas de consumo en su etiqueta: el precio por kWh no salta con ningún nivel de uso." : "No usage traps on its label: the price per kWh doesn't jump at any usage level.");
  return out;
}

export const KIT_ICS_WORDS = {
  en: {
    summary: (plan: string) => `Shop again: your ${plan} contract ends in 30 days`,
    monthly: (plan: string) => `Compare power prices again: ${plan} is month to month`,
    monthlyDesc: (plan: string, url: string) => `Your power plan (${plan}) is month to month, so its price can change every month. Compare every plan's real price: ${url}`,
    monthlyAlarm: "Compare power prices again on Wattch.",
    monthlyHead: "Usage traps to watch:",
    head: "Shop again before it ends. Usage traps to watch:",
    fee: "Early-cancel fee:",
    label: (url: string) => `The plan's fine print: ${url}`,
  },
  es: {
    summary: (plan: string) => `Vuelve a comparar: tu contrato ${plan} termina en 30 días`,
    monthly: (plan: string) => `Vuelve a comparar precios de luz: ${plan} es mes a mes`,
    monthlyDesc: (plan: string, url: string) => `Tu plan de luz (${plan}) es mes a mes, así que su precio puede cambiar cada mes. Compara el precio real de cada plan: ${url}`,
    monthlyAlarm: "Vuelve a comparar precios de luz en Wattch.",
    monthlyHead: "Trampas de consumo:",
    head: "Vuelve a comparar antes de que termine. Trampas de consumo:",
    fee: "Cargo por cancelar:",
    label: (url: string) => `La letra pequeña del plan: ${url}`,
  },
} as const;

/** The switch kit's calendar file: an all-day reminder 30 days before the new contract would end, with the traps. */
export function kitIcs(o: { plan: KitPlan; pricing: PlanPricing; now: Date; siteUrl: string; eflUrl?: string; lang?: Lang }): { ics: string; end: Date; filename: string } {
  const lang = o.lang ?? "en";
  const W = KIT_ICS_WORDS[lang];
  const monthly = o.pricing.termMonths <= 0;
  const end = reminderEnd(o.now, o.pricing.termMonths);
  const extra = [
    "",
    monthly ? W.monthlyHead : W.head,
    ...trapLines(o.pricing, lang).map((t) => `- ${t}`),
    `${W.fee} ${feeLine(o.pricing, lang)}`,
    ...(o.eflUrl ? [W.label(o.eflUrl)] : []),
  ];
  const ics = reminderIcs({ end, now: o.now, planName: o.plan.planName, url: o.siteUrl, lang, extra,
    ...(monthly ? { summary: W.monthly(o.plan.planName), desc: W.monthlyDesc(o.plan.planName, o.siteUrl), alarm: W.monthlyAlarm } : { summary: W.summary(o.plan.planName) }) });
  return { ics, end, filename: `wattch-shop-again-${o.plan.id}.ics` };
}

/** "March 14, 2027" for the sheet. */
export const endText = (end: Date, lang: Lang = "en") => dayText(end, lang);
