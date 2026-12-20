/**
 * One honest, dated line wherever Wattch shows plan prices: the prices come from the Nov 16 read, and the state
 * site's prices have moved since. The Dec 20 numbers are what the extension check measured on the real Power to
 * Choose results page for Houston ZIP 77002 ("See all", 144 plans; saved copy in test-data/ptc/, checked by
 * scripts/ext-check.mjs: 28 same price, 86 new price, the other 30 not in the Nov 16 read or not matched).
 * Dallas was not checked, so Dallas pages get only the dated first sentence. Change these only after a new check.
 */
import { LIST_DATE } from "@/lib/listDate";

export const DRIFT_CHECK = { listed: 144, changed: 86, same: 28, zip: "77002", on: { en: "Dec 20", es: "20 de dic" } } as const;
const rest = DRIFT_CHECK.listed - DRIFT_CHECK.changed - DRIFT_CHECK.same;

const DATED = {
  en: `Plan prices on Power to Choose change; this page's prices come from the ${LIST_DATE.en}, 2026 read.`,
  es: `Los precios de los planes en Power to Choose cambian; los precios de esta página vienen de la lectura del ${LIST_DATE.es} de 2026.`,
} as const;

const HOUSTON_CHECK = {
  en: `Live check ${DRIFT_CHECK.on.en} (Houston, ZIP ${DRIFT_CHECK.zip}): ${DRIFT_CHECK.changed} of the ${DRIFT_CHECK.listed} plans listed showed a different price, ${DRIFT_CHECK.same} still matched, and the other ${rest} weren't in the ${LIST_DATE.en} read or couldn't be matched.`,
  es: `Revisión en vivo del ${DRIFT_CHECK.on.es} (Houston, código postal ${DRIFT_CHECK.zip}): ${DRIFT_CHECK.changed} de los ${DRIFT_CHECK.listed} planes mostraban otro precio, ${DRIFT_CHECK.same} seguían igual y los otros ${rest} no estaban en la lectura del ${LIST_DATE.es} o no se pudieron emparejar.`,
} as const;

const OPEN = { en: "Open the plan's fine print before you switch.", es: "Abre la letra pequeña del plan antes de cambiarte." } as const;

/** The line for a page in this language and area (only Houston was live-checked). */
export function priceDrift(lang: "en" | "es", area: "houston" | "dallas"): string {
  return [DATED[lang], area === "houston" ? HOUSTON_CHECK[lang] : "", OPEN[lang]].filter(Boolean).join(" ");
}
