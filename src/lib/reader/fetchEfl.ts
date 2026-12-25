import { createHash } from "node:crypto";
import { fetchPublic } from "./safeFetch";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

export type FetchedEfl = { text: string; via: "direct" | "anakin"; sha256: string; ms: number; finalUrl: string };

/** `gone`: the site answered "not found" (404 or 410), so trying again won't help. `busy`: too many asks or trouble on its side (429, 5xx), so it might. */
export class ReadError extends Error {
  constructor(message: string, readonly gone = false, readonly busy = false) { super(message); }
}
const isBusy = (status: number) => status === 429 || status >= 500;
const isGone = (status: number) => status === 404 || status === 410;

/** A label is 1 to 6 pages. */
const MAX_PAGES = 40;

function safeUrl(u: string): string {
  try {
    return new URL(u.trim().replace(/ /g, "%20")).toString();
  } catch {
    throw new ReadError("This plan's fine-print link is broken.");
  }
}

async function pdfText(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  if (pdf.numPages > MAX_PAGES) throw new ReadError("That file is too long to be a label.");
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

const looksLikeEfl = (t: string) => /average\s+(monthly\s+)?(use|usage)|average price/i.test(t) && /kwh/i.test(t);

/**
 * Some label links don't lead straight to the label. Where the same label sits at a plainer address, use that:
 * - Vistra's shopping sites (Express Energy, Veteran Energy, TriEagle) open a viewer page that builds the PDF in
 *   the browser (a blob iframe). The PDF itself comes from /api/getdocument with the same plan code.
 * - Power to Choose links one Octopus plan to the Spanish label; the English one has the same plan code.
 */
export function plainLabelUrl(url: string, today = new Date()): string {
  const u = new URL(url);
  if (/\/PDFGenerator$/i.test(u.pathname) && u.searchParams.get("formType") === "EnergyFactsLabel" && u.searchParams.get("comProdId")) {
    const q = new URLSearchParams({
      docType: "EnergyFactsLabel",
      productid: u.searchParams.get("comProdId")!,
      efldate: `${today.toISOString().slice(0, 10)}T00:00:00`,
      tdsp: u.searchParams.get("tdsp") ?? "CENTERP",
      language: u.searchParams.get("lang") ?? "en",
      classification: u.searchParams.get("custClass") ?? "Residential",
    });
    return `${u.origin}/api/getdocument?${q}`;
  }
  if (u.hostname.endsWith("octopusenergy.com") && u.pathname.startsWith("/es/")) {
    u.pathname = u.pathname.slice(3);
    return u.toString();
  }
  return url;
}

/**
 * Opens a label straight from the provider's site: free, no other company involved. This is the only reader the website
 * uses. knownSha: when the file is byte-for-byte the one already read, its text isn't pulled out again (text is "").
 */
export async function readDirect(rawUrl: string, opts: { timeoutMs?: number; knownSha?: string } = {}): Promise<FetchedEfl> {
  const url = plainLabelUrl(safeUrl(rawUrl));
  const t0 = Date.now();
  const res = await fetchPublic(url, { timeoutMs: opts.timeoutMs ?? 25000, headers: { "user-agent": UA } });
  if (res.status !== 200) throw new ReadError("The provider's site didn't give us the file.", isGone(res.status), isBusy(res.status));
  const buf = res.bytes;
  if (!(buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46)) throw new ReadError("The page opened, but it isn't a PDF.");
  // hash first: the PDF reader takes over the buffer, and hashing it afterwards hashes nothing
  const sha256 = sha(buf);
  const done = (text: string): FetchedEfl => ({ text, via: "direct", sha256, ms: Date.now() - t0, finalUrl: res.finalUrl });
  if (opts.knownSha && sha256 === opts.knownSha) return done("");
  const text = await pdfText(buf);
  if (!looksLikeEfl(text)) throw new ReadError("The page opened, but it doesn't look like a fine-print label.");
  return done(text);
}

/** Does this link answer "not found"? Only the answer's status is looked at, never the page. */
export async function linkGone(rawUrl: string, timeoutMs = 8000): Promise<boolean> {
  try {
    return isGone((await fetchPublic(safeUrl(rawUrl), { timeoutMs, headers: { "user-agent": UA }, statusOnly: true })).status);
  } catch {
    return false; // couldn't ask, so we don't claim it's gone
  }
}

/**
 * Scripts on my own computer only (ingest, rehash), never the website: plain download first (free), and if the page needs
 * a real browser or blocks us, ask Anakin.io to read it. That second step can cost a paid read.
 */
export async function fetchEfl(rawUrl: string, opts: { anakinKey?: string; timeoutMs?: number } = {}): Promise<FetchedEfl> {
  const t0 = Date.now();
  try {
    return await readDirect(rawUrl, { timeoutMs: opts.timeoutMs });
  } catch {
    return anakinRead(plainLabelUrl(safeUrl(rawUrl)), t0, opts.anakinKey);
  }
}

export async function anakinRead(url: string, t0 = Date.now(), key?: string): Promise<FetchedEfl> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (key) headers["X-API-Key"] = key;
  let res = await scrape(url, headers);
  // too many at once: wait and try again (2 more tries) before giving up
  for (let i = 0; res.status === 429 && i < 2; i++) {
    await new Promise((r) => setTimeout(r, 4000 * (i + 1)));
    res = await scrape(url, headers);
  }
  if (!res.ok) throw new ReadError(res.status === 402 ? "Out of Anakin.io reads for now." : `Anakin.io couldn't open this page (${res.status}).`);
  const data = (await res.json()) as { markdown?: string; finalUrl?: string };
  const text = data.markdown ?? "";
  if (!looksLikeEfl(text)) throw new ReadError("The page opened, but it doesn't look like a fine-print label.");
  return { text, via: "anakin", sha256: sha(new TextEncoder().encode(text)), ms: Date.now() - t0, finalUrl: data.finalUrl ?? url };
}

function scrape(url: string, headers: Record<string, string>) {
  return fetch("https://api.anakin.io/v1/url-scraper/scrape", {
    method: "POST", headers, body: JSON.stringify({ url }), signal: AbortSignal.timeout(110000),
  });
}

export function sha(b: Uint8Array) {
  return createHash("sha256").update(b).digest("hex");
}
