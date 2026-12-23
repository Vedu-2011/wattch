import { annualCost, CHECK_TOLERANCE } from "@/lib/bill";
import { toClientPlan } from "@/lib/headline";
import type { Area } from "@/lib/plans/ptc";
import { AREAS } from "@/lib/plans/ptc";
import type { PlanPricing, PlanRecord } from "@/lib/plans/schema";
import { rankable, traps, yearFor } from "@/lib/rank";

/**
 * The open dataset behind /research: one row per plan, built only from data/plans*.json by
 * scripts/export-research.ts (never by hand). The page, the script and the tests all read this one file,
 * so the codebook can't drift from the CSV.
 */

/** The three usage levels every Electricity Facts Label prints an average price for. */
export const LABEL_KWH = [500, 1000, 2000] as const;
/** The yearly-cost usage levels (average kWh a month): a small, an average and a big home. */
export const YEAR_KWH = [600, 1100, 2100] as const;

export const DATASET = {
  readDate: "2026-12-22",
  files: { houston: "/data/wattch-efl-dec22-houston.csv", dallas: "/data/wattch-efl-dec22-dallas.csv", codebook: "/data/wattch-efl-dec22-codebook.csv" },
  citation: "Mellamputi, V. (2026). Wattch: Texas Electricity Facts Label dataset, Dec 22 2026 read. https://getwattch.vercel.app/research",
  license: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
  repo: "https://github.com/Vedu-2011/wattch",
} as const;

type Source = "ptc" | "label" | "wattch" | "check";
export type CodebookEntry = { column: string; unit: string; source: Source; en: string; es: string };

const k = (n: number) => n.toLocaleString("en-US");

/** Every column in the CSV, in order. */
export const CODEBOOK: CodebookEntry[] = [
  { column: "plan_id", unit: "text", source: "ptc", en: "Power to Choose's id for the plan (idKey). Unique across both areas.", es: "El id del plan en Power to Choose (idKey). Único en las dos zonas." },
  { column: "plan_name", unit: "text", source: "ptc", en: "Plan name as listed.", es: "Nombre del plan como aparece en la lista." },
  { column: "provider", unit: "text", source: "ptc", en: "Retail electric provider.", es: "Compañía de luz que vende el plan." },
  { column: "city", unit: "text", source: "ptc", en: "Delivery area: Houston (CenterPoint) or Dallas–Fort Worth (Oncor).", es: "Zona de entrega: Houston (CenterPoint) o Dallas–Fort Worth (Oncor)." },
  { column: "read_at_utc", unit: "ISO 8601 time, UTC", source: "check", en: "When Wattch downloaded this plan's label.", es: "Cuándo Wattch bajó la etiqueta de este plan." },
  { column: "rate_type", unit: "text", source: "ptc", en: "Fixed, Variable or Indexed, as listed.", es: "Fijo, variable o indexado, como aparece en la lista." },
  { column: "prepaid", unit: "yes / no", source: "ptc", en: "Prepaid plan.", es: "Plan prepagado." },
  { column: "time_of_use", unit: "yes / no", source: "ptc", en: "Listed as time-of-use (e.g. free nights).", es: "Aparece como plan por horario (por ejemplo, noches gratis)." },
  { column: "renewable_pct", unit: "percent", source: "ptc", en: "Renewable share, as listed.", es: "Porcentaje renovable, como aparece en la lista." },
  ...LABEL_KWH.map((n) => ({ column: `ptc_price_${n}_kwh`, unit: "cents per kWh", source: "ptc" as const, en: `Average price at ${k(n)} kWh a month as Power to Choose lists it (the number the state site sorts by).`, es: `Precio promedio con ${k(n)} kWh al mes como lo muestra Power to Choose (el número con el que ordena el sitio del estado).` })),
  ...LABEL_KWH.map((n) => ({ column: `label_price_${n}_kwh`, unit: "cents per kWh", source: "label" as const, en: `Average price at ${k(n)} kWh as read from the label. On verified rows it matches Wattch's rebuilt price; on mismatch rows it may be a misread. Blank if the label couldn't be read.`, es: `Precio promedio con ${k(n)} kWh según se leyó de la etiqueta. En filas verificadas coincide con el precio rehecho por Wattch; en filas que no cuadraron puede ser un error de lectura. Vacío si no se pudo leer.` })),
  ...LABEL_KWH.map((n) => ({ column: `wattch_price_${n}_kwh`, unit: "cents per kWh", source: "wattch" as const, en: `Wattch's own math at ${k(n)} kWh, rebuilt from the label's charges, credits and fees. Blank if unread.`, es: `El cálculo de Wattch con ${k(n)} kWh, rehecho con los cargos, créditos y cuotas de la etiqueta. Vacío si no se leyó.` })),
  { column: "max_gap_cents", unit: "cents per kWh", source: "check", en: "Largest gap between label_price and wattch_price over the three usage levels.", es: "La mayor diferencia entre label_price y wattch_price en los tres niveles de consumo." },
  { column: "read_by", unit: "text", source: "check", en: "Which reader turned the label into numbers, as logged: the AI model (e.g. claude-haiku-5-5), a plain-code reader (PDF form fields, or one provider's label layout), or the AI plus a code fix. Blank if unread.", es: "Qué lector convirtió la etiqueta en números, según el registro: el modelo de IA (por ejemplo claude-haiku-5-5), un lector de código simple (campos de formulario del PDF o el formato de etiqueta de una compañía) o la IA más un arreglo de código. Vacío si no se leyó." },
  { column: "check_status", unit: "verified / mismatch / could not read", source: "check", en: `verified = all three rebuilt prices within ${CHECK_TOLERANCE}¢ of the label; mismatch = at least one further off; could not read = no usable label text.`, es: `verified = los tres precios rehechos quedan a ${CHECK_TOLERANCE}¢ o menos de la etiqueta; mismatch = al menos uno queda más lejos; could not read = no hubo texto útil.` },
  { column: "delivery_filled", unit: "yes / no", source: "check", en: "The label didn't print delivery charges, so Wattch used the ones other verified labels in the area print.", es: "La etiqueta no imprimía los cargos de entrega; Wattch usó los que imprimen otras etiquetas verificadas de la zona." },
  { column: "term_months", unit: "months", source: "label", en: "Contract length (0 = month to month).", es: "Duración del contrato (0 = mes a mes)." },
  { column: "early_exit_fee_usd", unit: "US dollars", source: "label", en: "Early termination fee.", es: "Cuota por cancelar antes de tiempo." },
  { column: "early_exit_fee_per_month_left", unit: "yes / no", source: "label", en: "yes = the fee is charged per month left on the contract.", es: "yes = la cuota se cobra por cada mes que falta del contrato." },
  { column: "base_charge_usd", unit: "US dollars a month", source: "label", en: "Provider's fixed monthly charge.", es: "Cargo fijo mensual de la compañía." },
  { column: "bill_credits", unit: "text", source: "label", en: "Each credit as $amount @ min–max kWh; '(needs extra)' = autopay, paperless or similar. Separated by ' | '.", es: "Cada crédito como $monto @ mín–máx kWh; '(needs extra)' = pago automático, sin papel o algo parecido. Separados por ' | '." },
  { column: "usage_fees", unit: "text", source: "label", en: "Each minimum-use fee as $amount under N kWh. Separated by ' | '.", es: "Cada cuota por bajo consumo como $monto bajo N kWh. Separadas por ' | '." },
  { column: "trap_types", unit: "text", source: "wattch", en: "Wattch's trap tags from the label's numbers: credit (bill-credit cliff), minfee (minimum-use fee), cliff (price cliff), cond (needs autopay/extra), tier (tiered price), tou (time-of-use), setup (setup fee). Separated by ' | '.", es: "Las trampas que Wattch marca con los números de la etiqueta: credit (crédito con umbral), minfee (cuota por bajo consumo), cliff (salto de precio), cond (pide pago automático u otro requisito), tier (precio por bloques), tou (por horario), setup (cuota de alta). Separadas por ' | '." },
  { column: "ranked", unit: "yes / no", source: "wattch", en: "yes = Wattch puts a yearly price on it (verified, not prepaid, not variable, still listed).", es: "yes = Wattch le pone un precio anual (verificado, no prepagado, no variable, todavía en la lista)." },
  { column: "not_ranked_reason", unit: "text", source: "wattch", en: "Why not ranked: not verified, prepaid, variable rate, or left Power to Choose. Blank when ranked.", es: "Por qué no se clasifica: no verificado, prepagado, tarifa variable o salió de Power to Choose. Vacío si se clasifica." },
  ...YEAR_KWH.map((n) => ({ column: `yearly_cost_${n}_kwh_usd`, unit: "US dollars a year, before taxes", source: "wattch" as const, en: `Twelve monthly bills for a home averaging ${k(n)} kWh a month, shaped like a real year in the plan's area (ERCOT load profiles); autopay-type credits counted. Blank when not ranked.`, es: `Doce facturas mensuales para un hogar con un promedio de ${k(n)} kWh al mes, con la forma de un año real en la zona del plan (perfiles de carga de ERCOT); se cuentan los créditos de pago automático. Vacío si no se clasifica.` })),
  { column: "label_url", unit: "URL", source: "ptc", en: "The provider's Electricity Facts Label, as linked from Power to Choose.", es: "La etiqueta de datos de electricidad de la compañía, enlazada desde Power to Choose." },
  { column: "label_sha256", unit: "hex", source: "check", en: "SHA-256 of the label file Wattch read, so a later read can tell if it changed.", es: "SHA-256 del archivo de etiqueta que leyó Wattch, para saber después si cambió." },
];

export const COLUMNS = CODEBOOK.map((c) => c.column);
export type ResearchRow = Record<(typeof COLUMNS)[number], string>;

const yn = (b: boolean) => (b ? "yes" : "no");
const num = (n: number | undefined | null) => (n === undefined || n === null ? "" : String(Math.round(n * 10000) / 10000));
const usd = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const STATUS: Record<PlanRecord["check"]["status"], string> = { verified: "verified", mismatch: "mismatch", unread: "could not read" };

function credits(p: PlanPricing): string {
  return p.credits.map((c) => `$${usd(c.dollars)} @ ${c.minKwh}–${c.maxKwh ?? "∞"} kWh${c.conditional ? " (needs extra)" : ""}`).join(" | ");
}

function notRankedReason(r: PlanRecord, listed: boolean): string {
  if (r.check.status !== "verified" || !r.pricing) return "not verified";
  if (r.meta.prepaid) return "prepaid";
  if (r.meta.rateType.toLowerCase() === "variable") return "variable rate";
  if (!listed) return "left Power to Choose";
  return "";
}

/** One CSV row for one plan record. */
export function researchRow(r: PlanRecord, area: Area): ResearchRow {
  const c = toClientPlan(r);
  const ranked = rankable([c]).length === 1;
  const p = r.pricing;
  const row = (kwh: number) => r.check.rows.find((x) => x.kwh === kwh);
  const gaps = r.check.rows.map((x) => Math.abs(x.printed - x.ours));
  const out: Record<string, string> = {
    plan_id: r.meta.id, plan_name: r.meta.planName, provider: r.meta.provider, city: AREAS[area].city,
    read_at_utc: r.read.fetchedAt, rate_type: r.meta.rateType, prepaid: yn(r.meta.prepaid), time_of_use: yn(r.meta.timeOfUse),
    renewable_pct: num(r.meta.renewablePct),
    max_gap_cents: gaps.length ? num(Math.max(...gaps)) : "",
    read_by: r.pricing ? r.read.parsedBy : "",
    check_status: STATUS[r.check.status], delivery_filled: yn(r.check.tduFilled === true),
    term_months: p ? num(p.termMonths) : "", early_exit_fee_usd: p ? num(p.earlyTerminationFee.dollars) : "",
    early_exit_fee_per_month_left: p ? yn(p.earlyTerminationFee.perMonthRemaining) : "",
    base_charge_usd: p ? num(p.baseChargeDollars) : "",
    bill_credits: p ? credits(p) : "",
    usage_fees: p ? p.usageFees.map((f) => `$${usd(f.dollars)} under ${f.belowKwh} kWh`).join(" | ") : "",
    // a $0 "fee" is not a trap (the site's no-cliffs filter ignores it too)
    trap_types: p ? traps(p).filter((t) => t.key !== "minfee" || p.usageFees.some((f) => f.dollars > 0)).map((t) => t.key).join(" | ") : "",
    ranked: yn(ranked), not_ranked_reason: ranked ? "" : notRankedReason(r, c.listed !== false),
    label_url: r.meta.eflUrl, label_sha256: r.read.sha256,
  };
  for (const n of LABEL_KWH) {
    out[`ptc_price_${n}_kwh`] = num(r.meta.ptc[`k${n}` as "k500"]);
    out[`label_price_${n}_kwh`] = p ? num(row(n)?.printed ?? p.labelAvg[`k${n}` as "k500"]) : "";
    out[`wattch_price_${n}_kwh`] = p ? num(row(n)?.ours) : "";
  }
  for (const n of YEAR_KWH) {
    out[`yearly_cost_${n}_kwh_usd`] = ranked && p ? annualCost(p, yearFor(n, true, area), { includeConditional: true }).toFixed(2) : "";
  }
  return out as ResearchRow;
}

/** RFC 4180 quoting: wrap in quotes when a field holds a comma, quote or line break. */
export const csvField = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** Starts with a UTF-8 byte-order mark so Excel on Windows shows "Dallas–Fort Worth" and Spanish accents correctly. */
export const toCsv = (head: string[], rows: string[][]) => "\uFEFF" + [head, ...rows].map((r) => r.map(csvField).join(",")).join("\n") + "\n";

export function researchCsv(plans: PlanRecord[], area: Area): string {
  return toCsv(COLUMNS, plans.map((p) => { const r = researchRow(p, area); return COLUMNS.map((c) => r[c]); }));
}

export function codebookCsv(): string {
  return toCsv(["column", "unit", "source", "description_en", "description_es"], CODEBOOK.map((c) => [c.column, c.unit, c.source, c.en, c.es]));
}
