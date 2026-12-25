import { NextResponse } from "next/server";
import { planById } from "@/lib/plans/data";
import { ReadError, linkGone, readDirect } from "@/lib/reader/fetchEfl";
import { ptcAveragesOnLabel } from "@/lib/reader/templates";
import { canRecheck, labelChecks } from "@/lib/plans/recheck";
import type { PlanRecord } from "@/lib/plans/schema";

export const maxDuration = 30;

/**
 * Re-fetches one plan's fine print right now and says whether it changed since Wattch read it. No AI call, no cost.
 * same: the file is byte-for-byte the one we read. pricesSame: the file differs (often just a new print date),
 * but the three average prices we checked are still printed in its price row.
 * Only the provider's own site is asked; Anakin.io is for the scripts on my own computer.
 */
const MSG = {
  en: { unknown: "We don't know that plan.", down: "Couldn't open the provider's label right now. Try again in a minute.",
    gone: "The provider's label file isn't there right now (its link answers \"not found\"). Wattch's numbers come from the copy it read earlier.",
    browser: "This label only opens in a real browser, so Wattch can't check it again from here. Use the link to the original label to look yourself.",
    unread: "Wattch hasn't read this label's prices yet, so there's nothing to compare it with." },
  es: { unknown: "No conocemos ese plan.", down: "No pudimos abrir la etiqueta del proveedor ahora. Intenta de nuevo en un minuto.",
    gone: "El archivo de la etiqueta del proveedor no está ahora (su enlace dice \"no encontrado\"). Los números de Wattch salen de la copia que leyó antes.",
    browser: "Esta etiqueta solo se abre en un navegador real, así que Wattch no puede revisarla otra vez desde aquí. Usa el enlace a la etiqueta original para verla tú.",
    unread: "Wattch todavía no ha leído los precios de esta etiqueta, así que no hay nada con qué compararla." },
} as const;

type Check = { ok: true; via: PlanRecord["read"]["via"]; ms: number; same: boolean; pricesSame: boolean; readAt: string; fileKnown: boolean } | { ok: false; why: "gone" | "browser" | "down" };

async function check(rec: PlanRecord): Promise<Check> {
  try {
    const f = await readDirect(rec.meta.eflUrl, { timeoutMs: 15000, knownSha: rec.read.sha256 });
    const same = f.sha256 === rec.read.sha256;
    const pricesSame = same || (rec.pricing ? ptcAveragesOnLabel(f.text, rec.pricing.labelAvg) : false);
    // hand-read labels without a stored fingerprint: we can't say whether the file is new, only whether the prices match
    return { ok: true, via: f.via, ms: f.ms, same, pricesSame, readAt: rec.read.fetchedAt, fileKnown: Boolean(rec.read.sha256) };
  } catch (e) {
    // a file that's gone (404/410) isn't "try again later". Look at the link people click too: the download can use another address.
    if ((e instanceof ReadError && e.gone) || (await linkGone(rec.meta.eflUrl))) return { ok: false, why: "gone" };
    // the site answered, but not with a label we can read. A site that is slow, busy or down gets "try again" instead.
    return { ok: false, why: e instanceof ReadError && !e.busy && rec.read.via === "anakin" ? "browser" : "down" };
  }
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const id = sp.get("id") ?? "";
  const m = MSG[sp.get("lang") === "es" ? "es" : "en"];
  const rec = planById(id);
  if (!rec) return NextResponse.json({ ok: false, message: m.unknown }, { status: 404 });
  // never read: "it changed since Wattch read it" would be false
  if (!canRecheck(rec)) return NextResponse.json({ ok: false, message: m.unread });
  // one look per plan per minute however many people ask, to go easy on the providers' sites
  const c = await labelChecks.get(rec.meta.id, () => check(rec));
  // plain words only — never a raw error from the provider's site
  if (!c.ok) return NextResponse.json({ ok: false, gone: c.why === "gone", message: m[c.why] });
  // one minute at the CDN too: repeat clicks (or a crowd at a demo) don't re-download the provider's file every time
  return NextResponse.json(c, { headers: { "Cache-Control": "public, s-maxage=60" } });
}
