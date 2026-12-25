import { LIST_DATE } from "./listDate";
import { modeledLine } from "./modeledWords";
/**
 * English + Spanish words for the core flow (home → pick usage → the wall → the answer).
 * Numbers never live here: every number is still computed by code and dropped into these sentences.
 * Spanish written by Claude Code — have a native speaker read it before the demo.
 */
export type Lang = "en" | "es";
export const LANGS: Lang[] = ["en", "es"];
export const asLang = (v: string | null | undefined): Lang => (v === "es" ? "es" : "en");

/** A sentence split around its numbers (text, n, text, n, text, n, text) so the numbers can be bold. */
type Parts = readonly [string, string, string, string, string, string, string];

const n = (x: number, lang: Lang) => x.toLocaleString(lang === "es" ? "es-US" : "en-US");

export const MONTHS_BY_LANG: Record<Lang, readonly string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
};

export const TRAP_LABELS: Record<Lang, Record<string, string>> = {
  en: {},
  es: {
    credit: "Crédito con trampa", minfee: "Cargo por uso mínimo", cliff: "Salto de precio", cond: "Requiere pago automático",
    tier: "Precio por niveles", tou: "Por horario", setup: "Cargo de inicio",
  },
};

const en = {
  // home
  badge: (total: number, date: string) => `${total} Houston plans · fine print read ${date}`,
  award: "Honorable Mention, STEM2Connect AI Hackathon 2026",
  awardNote: "Built after GenHacks opened (first commit Nov 15, 2026); since then I added Switch for me, the Chrome extension, the smart meter upload, the accuracy study and the open data.",
  heroTitle: "Your power plan's real price is in the fine print.",
  heroBody: "Texas lets you pick your electricity plan, then hides the real price in a PDF. Wattch reads the fine print of every Houston plan it can open, checks its own work against the label, and does the honest math at your usage.",
  methodStrip: "AI reads each label. Plain code does all the money math, and checks the AI against the 3 prices the label prints. If they don't match, the plan isn't ranked.",
  methodLink: (n: number) => `See the ${n} plans Wattch couldn't verify`,
  statTrap: "with a usage trap",
  stickyCta: "See what your plan really costs",
  foundInFine: "Found in the fine print",
  carousel: (sticker: string, real: string, over: string): Parts => [`Advertised `, sticker, `. Using 1,100 kWh a month through a Houston year, you'd really pay `, real, ` — `, over, ` more a year.`],
  seeFinePrint: "See the fine print",
  exampleOf: (i: number, total: number) => `Example ${i} of ${total}`,
  labelCaption: "The plan's own Electricity Facts Label",
  advertised: "Advertised", really: "really",
  heroAt: (kwh: number) => `At ${n(kwh, "en")} kWh a month through a Houston year`,
  heroMore: (over: string) => `${over} more a year than the sticker says.`,
  theCatch: "The catch",
  moreTraps: "More fine print I caught",
  // picker
  pickerQ: "How much power do you use in a month?",
  pickerHint: (avg: number) => `It's on your bill as "kWh used." For the best answer, add up the last 12 months from your bill's usage chart and divide by 12. Not sure? The average Texas home uses about ${n(avg, "en")} kWh a month.`,
  presets: ["Small apartment", "Average home", "Big house, hot summer"],
  readEvery: "Read every plan",
  pickerBad: "Pick a number between 100 and 5,000.",
  areaQ: "Where do you live?", areaHouston: "Houston (CenterPoint)", areaDallas: "Dallas–Fort Worth (Oncor)",
  // wall
  wallReading: "Reading the fine print…",
  progressName: "Plans shown",
  progressOf: (n: number, total: number) => `${n} of ${total}`,
  wallDone: "Fine print, read.",
  wallIntro: (when: string) => `Each tile is one real Houston plan. Wattch read every label it could open on ${when}. ✓ means our math rebuilt the label's own prices to about a tenth of a cent.`,
  counterRead: "plans",
  counterChecked: "checked ✓",
  tileTou: "time-of-use",
  tileCliff: "cliff",
  tileGone: "left the list",
  tileMismatch: "Didn't add up",
  tileUnread: "Couldn't open",
  kwhNote: (note: "low" | "high" | "bad", kwh: number) =>
    note === "bad" ? `That usage didn't look like a number, so this shows an average home (${n(kwh, "en")} kWh). Change it below.`
    : note === "low" ? `That's below the lowest usage Wattch prices, so this starts at ${n(kwh, "en")} kWh. Change it below.`
    : `That's more than ${n(kwh, "en")} kWh, the most Wattch prices, so this uses ${n(kwh, "en")} kWh.`,
  noneTitle: "No plan passes all your filters.",
  noneBody: "Turn one of them off below and the list comes back.",
  youAverage: (kwh: number, mine: boolean) => `You average ${n(kwh, "en")} kWh a month${mine ? " (your own 12 months)" : ""}`,
  tSeasons: "Houston seasons", tSeasonsHint: "August ≈ 2.6× February",
  tLocked: "Price locked 12+ months", tNoCliffs: "No bill-credit traps", tGreen: "50%+ renewable",
  tRated: "4+ stars", tRatedHint: "Power to Choose rating", tAutopay: "Count autopay discounts",
  monthPrice: (m: number) => (m <= 0 ? "month-to-month price" : `${m}-month price`),
  perYear: "/yr",
  compareWith1: "Compare with #1 →",
  rankNote: (notRanked: number) => `Yearly cost at prices as of ${LIST_DATE.en}, before taxes. ${notRanked} variable-rate plans aren't ranked: their price can change every month, so a yearly number would be a guess. Prepaid plans, plans we couldn't verify, and plans that have left Power to Choose since Wattch read them aren't ranked either.`,
  // reveal
  atUsage: (kwh: number, seasons: boolean, mine: boolean) => mine
    ? `With your own 12 months (about ${n(kwh, "en")} kWh a month)`
    : `${modeledLine("en", kwh, seasons)}${seasons ? ", with real Houston seasons" : ""}`,
  /** tied (here and below) = other plans share that lowest price, so it is "a plan tied for", not "the plan with" */
  moreAYear: (filtered: boolean, tied = false) => `more a year — if you pick ${tied ? "a plan tied for" : "the plan with"} the lowest advertised price on the state's ${LIST_DATE.en} list${filtered ? " (among the plans Wattch ranks that pass your filters)" : ""}.`,
  stateFirst: (rank: number, tied = false) => `${tied ? "Tied for lowest" : "Lowest sticker"}, ${LIST_DATE.en} · #${rank}\u00a0for\u00a0you`,
  yourFirst: "Your #1",
  /** under the gap when your #1 is a short plan: plain about needing to switch again, then the 12+ month-only number
   *  (save = null when there is no saving to keep, e.g. "Just shopping" on the home page: that sentence is left out) */
  shortTerm: (term: number, save: string | null, lockedGap: string | null, tied = false) => {
    const after = term <= 0 ? "" : term === 1 ? " after 1 month" : ` after ${term} months`;
    return (term <= 0 ? "Your #1 here is a month-to-month plan, so its price can change every month. " : `Your #1 here is a ${term}-month plan, so its price can change${after}. `) +
    (save ? `To keep the full ${save} saving, you'd have to switch plans again${after || " if the price goes up"}. ` : "") +
    (lockedGap ? `Comparing only plans locked for 12 months or more, ${tied ? "one tied for" : "the one with"} the lowest advertised price costs ${lockedGap} more a year.` : `Comparing only plans locked for 12 months or more, ${tied ? "one tied for" : "the one with"} the lowest advertised price is the cheapest.`);
  },
  showLocked: "Show only plans locked 12+ months",
  why: "Why?",
  creditNeeds: (kwh: number) => `credit needs ${n(kwh, "en")} kWh`,
  bestTitle: "Your best plan: ",
  /** same = your best plan IS the lowest-priced one; false = another plan is, and it costs under $1 a year more */
  bestBody: (provider: string, annual: string, tied = false, filtered = false, same = true) => `${provider} · ${annual} a year. ${same ? "Here it is also " : ""}${tied ? (same ? "a plan tied for" : "A plan tied for") : same ? "the plan with" : "The plan with"} the lowest advertised price on the state's ${LIST_DATE.en} list${filtered ? " (among the plans Wattch ranks that pass your filters)" : ""}${same ? "" : " costs less than $1 a year more here"} — drag the slider to see where that stops being true.`,
  seeMath: "See the math",
  openFirst: (name: string) => `Open the fine print of ${name}`,
  sideBySide: "Side by side",
  surpriseEyebrow: "Biggest gap between sticker and real price",
  surpriseBody: (sticker: string, real: string, over: string): Parts => [`Advertised at `, sticker, ` per kWh. Over your year you'd really pay `, real, ` — `, over, ` more than the sticker price suggests.`],
  showWhy: "Show me why",
  sticker: "sticker", real: "real",
  /** basis = what the gap was modeled for (MODELED), or null when it was priced with the visitor's own 12 months */
  shareGap: (gap: string, basis: string | null, tied = false, filtered = false) => `${tied ? "A power plan tied for" : "The power plan with"} the lowest advertised price on the state's ${LIST_DATE.en} list${filtered ? " (among the plans Wattch ranks that pass my filters)" : ""} would cost me ${gap} more a year than my best plan${basis ? ` (${basis})` : ""}. Wattch read the fine print of every Houston plan it could open:`,
  shareBest: "Wattch read the fine print of every Houston power plan it could open and found my best one:",
  shareMine: "Share my result", shareCard: "Share card", linkCopied: "Link copied",
  shareFailed: "Couldn't share — copy the address bar instead",
  usageByMonth: "Your usage by month",
  monthsUnder: (k: number, line: number) => `${k} ${k === 1 ? "month" : "months"} under ${n(line, "en")} kWh`,
  switchTo: "Español",
};

export type Words = typeof en;

const es: Words = {
  badge: (total, date) => `${total} planes de Houston · letra pequeña leída el ${date}`,
  award: "Mención honorífica, STEM2Connect AI Hackathon 2026",
  awardNote: "Hecho después de que abrió GenHacks (primer commit: 15 de noviembre de 2026); desde entonces agregué el botón Cámbiame de plan, la extensión de Chrome, la opción de subir el archivo del medidor inteligente, el estudio de precisión y los datos abiertos.",
  heroTitle: "El precio real de tu plan de luz está en la letra pequeña.",
  heroBody: "Texas te deja escoger tu plan de electricidad, pero esconde el precio real en un PDF. Wattch lee la letra pequeña de cada plan de Houston que puede abrir, revisa su propio trabajo contra la etiqueta y hace las cuentas honestas con tu consumo.",
  methodStrip: "La IA lee cada etiqueta. Un código sencillo hace todas las cuentas de dinero y revisa a la IA contra los 3 precios que imprime la etiqueta. Si no coinciden, el plan no entra en la lista.",
  methodLink: (n) => `Ver los ${n} planes que Wattch no pudo verificar`,
  statTrap: "con una trampa de consumo",
  stickyCta: "Mira lo que de verdad cuesta tu plan",
  foundInFine: "Encontrado en la letra pequeña",
  carousel: (sticker, real, over) => [`Anunciado a `, sticker, `. Usando 1,100 kWh al mes durante un año en Houston, en realidad pagarías `, real, ` — `, over, ` más al año.`],
  seeFinePrint: "Ver la letra pequeña",
  exampleOf: (i, total) => `Ejemplo ${i} de ${total}`,
  labelCaption: "La etiqueta oficial del plan (Electricity Facts Label, en inglés)",
  advertised: "Anunciado", really: "en realidad",
  heroAt: (kwh) => `Con ${n(kwh, "es")} kWh al mes durante un año en Houston`,
  heroMore: (over) => `${over} más al año de lo que dice el precio anunciado.`,
  theCatch: "La trampa",
  moreTraps: "Más letra pequeña que encontré",
  pickerQ: "¿Cuánta luz usas al mes?",
  pickerHint: (avg) => `Aparece en tu factura como "kWh usados". Para la mejor respuesta, suma los últimos 12 meses de la gráfica de consumo de tu factura y divide entre 12. ¿No sabes? Un hogar promedio en Texas usa unos ${n(avg, "es")} kWh al mes.`,
  presets: ["Apartamento pequeño", "Casa promedio", "Casa grande, verano caluroso"],
  readEvery: "Leer todos los planes",
  pickerBad: "Escoge un número entre 100 y 5,000.",
  areaQ: "¿Dónde vives?", areaHouston: "Houston (CenterPoint)", areaDallas: "Dallas–Fort Worth (Oncor)",
  wallReading: "Leyendo la letra pequeña…",
  progressName: "Planes mostrados",
  progressOf: (n, total) => `${n} de ${total}`,
  wallDone: "Letra pequeña, leída.",
  wallIntro: (when) => `Cada cuadro es un plan real de Houston. Wattch leyó cada etiqueta que pudo abrir el ${when}. ✓ quiere decir que nuestras cuentas reconstruyeron los precios de la propia etiqueta, con cerca de una décima de centavo de diferencia o menos.`,
  counterRead: "planes",
  counterChecked: "revisados ✓",
  tileTou: "por horario",
  tileCliff: "trampa",
  tileGone: "ya no está",
  tileMismatch: "No cuadró",
  tileUnread: "No se pudo abrir",
  kwhNote: (note, kwh) =>
    note === "bad" ? `Ese consumo no parecía un número, así que esto muestra un hogar promedio (${n(kwh, "es")} kWh). Cámbialo abajo.`
    : note === "low" ? `Eso está por debajo del mínimo que Wattch calcula, así que empieza en ${n(kwh, "es")} kWh. Cámbialo abajo.`
    : `Eso es más de ${n(kwh, "es")} kWh, lo máximo que Wattch calcula, así que usa ${n(kwh, "es")} kWh.`,
  noneTitle: "Ningún plan pasa todos tus filtros.",
  noneBody: "Quita uno abajo y la lista vuelve.",
  youAverage: (kwh, mine) => `Usas en promedio ${n(kwh, "es")} kWh al mes${mine ? " (tus propios 12 meses)" : ""}`,
  tSeasons: "Temporadas de Houston", tSeasonsHint: "agosto ≈ 2.6× febrero",
  tLocked: "Precio fijo 12+ meses", tNoCliffs: "Sin créditos con trampa", tGreen: "50%+ renovable",
  tRated: "4+ estrellas", tRatedHint: "calificación de Power to Choose", tAutopay: "Contar descuentos por pago automático",
  monthPrice: (m) => (m <= 0 ? "precio mes a mes" : m === 1 ? "precio por 1 mes" : `precio por ${m} meses`),
  perYear: "/año",
  compareWith1: "Comparar con el #1 →",
  rankNote: (notRanked) => `Costo anual con precios del ${LIST_DATE.es}, sin impuestos. ${notRanked} planes de tarifa variable no están en la lista: su precio puede cambiar cada mes, así que un número anual sería adivinar. Los planes prepagados, los que no pudimos verificar y los que ya salieron de Power to Choose después de que Wattch los leyó tampoco.`,
  atUsage: (kwh, seasons, mine) => mine
    ? `Con tus propios 12 meses (unos ${n(kwh, "es")} kWh al mes)`
    : `${modeledLine("es", kwh, seasons)}${seasons ? ", con las temporadas reales de Houston" : ""}`,
  moreAYear: (filtered, tied = false) => `más al año — si escoges ${tied ? "un plan empatado con" : "el plan con"} el precio anunciado más bajo en la lista del estado del ${LIST_DATE.es}${filtered ? " (entre los planes que Wattch ordena por costo y que pasan tus filtros)" : ""}.`,
  stateFirst: (rank, tied = false) => `${tied ? "Menor (empatado)" : "Menor anunciado"}, ${LIST_DATE.es} · #${rank}\u00a0para\u00a0ti`,
  yourFirst: "Tu #1",
  shortTerm: (term, save, lockedGap, tied = false) => {
    const after = term <= 0 ? "" : term === 1 ? " después de 1 mes" : ` después de ${term} meses`;
    return (term <= 0 ? "Tu #1 aquí es un plan mes a mes, así que su precio puede cambiar cada mes. " : `Tu #1 aquí es un plan de ${term === 1 ? "1 mes" : `${term} meses`}, así que su precio puede cambiar${after}. `) +
    (save ? `Para conservar todo el ahorro de ${save}, tendrías que cambiar de plan otra vez${after || " si el precio sube"}. ` : "") +
    (lockedGap ? `Comparando solo planes con precio fijo por 12 meses o más, ${tied ? "uno empatado con el precio anunciado más bajo" : "el que anuncia el precio más bajo"} cuesta ${lockedGap} más al año.` : `Comparando solo planes con precio fijo por 12 meses o más, ${tied ? "uno empatado con el precio anunciado más bajo" : "el que anuncia el precio más bajo"} también es el más barato.`);
  },
  showLocked: "Mostrar solo planes con precio fijo 12+ meses",
  why: "¿Por qué?",
  creditNeeds: (kwh) => `el crédito pide ${n(kwh, "es")} kWh`,
  bestTitle: "Tu mejor plan: ",
  bestBody: (provider, annual, tied = false, filtered = false, same = true) => `${provider} · ${annual} al año. ${same ? "Aquí también es " : ""}${tied ? (same ? "un plan empatado con" : "Un plan empatado con") : same ? "el plan con" : "El plan con"} el precio anunciado más bajo en la lista del estado del ${LIST_DATE.es}${filtered ? " (entre los planes que Wattch ordena por costo y que pasan tus filtros)" : ""}${same ? "" : " cuesta aquí menos de $1 más al año"} — mueve la barra para ver dónde deja de ser cierto.`,
  seeMath: "Ver las cuentas",
  openFirst: (name) => `Abrir la letra pequeña de ${name}`,
  sideBySide: "Lado a lado",
  surpriseEyebrow: "La mayor diferencia entre el precio anunciado y el real",
  surpriseBody: (sticker, real, over) => [`Anunciado a `, sticker, ` por kWh. En tu año pagarías en realidad `, real, ` — `, over, ` más de lo que sugiere el precio anunciado.`],
  showWhy: "Muéstrame por qué",
  sticker: "anunciado", real: "real",
  shareGap: (gap, basis, tied = false, filtered = false) => `${tied ? "Un plan empatado con" : "El plan con"} el precio anunciado más bajo en la lista del estado del ${LIST_DATE.es}${filtered ? " (entre los planes que Wattch ordena por costo y que pasan mis filtros)" : ""} me costaría ${gap} más al año que mi mejor plan${basis ? ` (${basis})` : ""}. Wattch leyó la letra pequeña de cada plan de Houston que pudo abrir:`,
  shareBest: "Wattch leyó la letra pequeña de cada plan de luz de Houston que pudo abrir y encontró el mejor para mí:",
  shareMine: "Compartir mi resultado", shareCard: "Tarjeta para compartir", linkCopied: "Enlace copiado",
  shareFailed: "No se pudo compartir — copia la dirección de la barra",
  usageByMonth: "Tu consumo por mes",
  monthsUnder: (k, line) => `${k} ${k === 1 ? "mes" : "meses"} por debajo de ${n(line, "es")} kWh`,
  switchTo: "English",
};

export const WORDS: Record<Lang, Words> = { en, es };

/**
 * Words for one area. Every "Houston" in the dictionary means the place, so other areas swap the city name in;
 * the season hint is the one number that differs (Dallas: Aug 1.53 ÷ Feb 0.85 ≈ 1.8×, and winter is high too —
 * data/seasons-dallas.json).
 */
export function words(lang: Lang, area: "houston" | "dallas" = "houston"): Words {
  const w = WORDS[lang];
  if (area === "houston") return w;
  const city = "Dallas–Fort Worth";
  const swap = (s: string) => s.replaceAll("Houston", city);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(w)) {
    if (typeof v === "string") out[k] = swap(v);
    else if (typeof v === "function") out[k] = (...a: unknown[]) => { const r = (v as (...x: unknown[]) => unknown)(...a); return typeof r === "string" ? swap(r) : Array.isArray(r) ? r.map((x) => (typeof x === "string" ? swap(x) : x)) : r; };
    else if (Array.isArray(v)) out[k] = v.map((x) => (typeof x === "string" ? swap(x) : x));
  }
  out.tSeasonsHint = lang === "es" ? "agosto ≈ 1.8× febrero; enero también alto" : "August ≈ 1.8× February; January runs high too";
  return out as Words;
}
