/**
 * One honest, dated line wherever Wattch shows plan prices: the prices come from the Nov 16 read, and the state
 * site's prices have moved since. The Dec 20 numbers are what the extension check measured on the real Power to
 * Choose results page for ZIP 77002 ("See all", 144 plans; saved copy in test-data/ptc/, checked by
 * scripts/ext-check.mjs). Change these only after a new measured check.
 */
import { LIST_DATE } from "@/lib/listDate";

export const DRIFT_CHECK = { listed: 144, changed: 86, same: 28, zip: "77002", on: { en: "Dec 20", es: "20 de dic" } } as const;

export const PRICE_DRIFT = {
  en: `Plan prices on Power to Choose change; this page uses the ${LIST_DATE.en}, 2026 read. Live check ${DRIFT_CHECK.on.en} (ZIP ${DRIFT_CHECK.zip}): ${DRIFT_CHECK.changed} of the ${DRIFT_CHECK.listed} plans listed showed a different price, ${DRIFT_CHECK.same} still matched. Open the plan's fine print before you switch.`,
  es: `Los precios de los planes en Power to Choose cambian; esta página usa la lectura del ${LIST_DATE.es} de 2026. Revisión en vivo del ${DRIFT_CHECK.on.es} (código postal ${DRIFT_CHECK.zip}): ${DRIFT_CHECK.changed} de los ${DRIFT_CHECK.listed} planes mostraban otro precio y ${DRIFT_CHECK.same} seguían igual. Abre la letra pequeña del plan antes de cambiarte.`,
} as const;
