import { lookup as dnsLookup } from "node:dns/promises";
import type { IncomingMessage } from "node:http";
import { type RequestOptions, request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import { isPublicAddress } from "./publicAddress";

/** The biggest label is well under 3 MB; anything over this isn't a label. */
export const MAX_LABEL_BYTES = 8 * 1024 * 1024;
export const MAX_REDIRECTS = 5;
const REDIRECTS = [301, 302, 303, 307, 308];

export type Address = { address: string; family: number };
export type Reply = { status: number; location: string | null; bytes: Uint8Array };
export type Ask = { url: URL; to: Address; headers: Record<string, string>; maxBytes: number; timeoutMs: number; statusOnly: boolean };
export type Net = { resolve: (host: string) => Promise<Address[]>; ask: (a: Ask) => Promise<Reply> };
export type FetchOpts = { timeoutMs: number; headers?: Record<string, string>; maxBytes?: number; statusOnly?: boolean; net?: Partial<Net> };
export type Fetched = { status: number; bytes: Uint8Array; finalUrl: string };

export class BlockedAddressError extends Error {}

/** Every hop is https on the normal port. A plain-http link is asked for over https; anything else is refused. */
function httpsOnly(url: URL): URL {
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) throw new BlockedAddressError("Not a plain https address.");
  if (url.protocol === "https:") return url;
  const secure = new URL(url.href);
  secure.protocol = "https:";
  return secure;
}

function unpack(raw: Buffer, encoding: string | undefined, maxBytes: number): Uint8Array {
  const limit = { maxOutputLength: maxBytes };
  if (encoding === "gzip" || encoding === "x-gzip") return new Uint8Array(gunzipSync(raw, limit));
  if (encoding === "br") return new Uint8Array(brotliDecompressSync(raw, limit));
  if (encoding === "deflate") return new Uint8Array(inflateSync(raw, limit));
  return new Uint8Array(raw);
}

/** Reads a reply's body, giving up as soon as it passes maxBytes. */
export function readBody(res: IncomingMessage, maxBytes: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const tooBig = () => { res.destroy(); reject(new Error("The file is too big to be a label.")); };
    if (Number(res.headers["content-length"]) > maxBytes) return tooBig();
    const chunks: Buffer[] = [];
    let got = 0;
    res.on("data", (c: Buffer) => { got += c.length; if (got > maxBytes) tooBig(); else chunks.push(c); });
    res.on("error", reject);
    res.on("aborted", () => reject(new Error("The site hung up.")));
    res.on("end", () => { try { resolve(unpack(Buffer.concat(chunks), res.headers["content-encoding"], maxBytes)); } catch (e) { reject(e); } });
  });
}

/** One request to one already-checked address (`to`), so the name can't point somewhere else between the check and the call. */
function askPinned({ url, to, headers, maxBytes, timeoutMs, statusOnly }: Ask): Promise<Reply> {
  const lookup = ((_h: string, o: { all?: boolean }, done: (e: null, a: string | Address[], f?: number) => void) =>
    o.all ? done(null, [to]) : done(null, to.address, to.family)) as unknown as NonNullable<RequestOptions["lookup"]>;
  return new Promise((resolve, reject) => {
    const req = httpsRequest(url, { method: "GET", lookup, headers: { accept: "*/*", "accept-encoding": "identity", ...headers }, signal: AbortSignal.timeout(Math.max(1, timeoutMs)) }, (res) => {
      const status = res.statusCode ?? 0;
      const location = REDIRECTS.includes(status) ? res.headers.location ?? null : null;
      if (statusOnly || location) {
        res.on("error", () => {}); // hanging up on purpose
        resolve({ status, location, bytes: new Uint8Array() });
        res.destroy();
        return;
      }
      readBody(res, maxBytes).then((bytes) => resolve({ status, location, bytes }), reject);
    });
    req.on("error", reject);
    req.end();
  });
}

const realNet: Net = { resolve: (host) => dnsLookup(host, { all: true }), ask: askPinned };

function inTime<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("The site took too long.")), Math.max(1, ms)); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/**
 * Downloads one file from a provider's site. The link comes from the state's plan list and a site can redirect
 * anywhere, so each hop is checked: https only, every address the name has must be on the public internet, at most
 * MAX_REDIRECTS hops, one time limit for the whole trip and one size limit.
 */
export async function fetchPublic(rawUrl: string, opts: FetchOpts): Promise<Fetched> {
  const net = { ...realNet, ...opts.net };
  const deadline = Date.now() + opts.timeoutMs;
  let url = httpsOnly(new URL(rawUrl));
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const found = isIP(host) ? [{ address: host, family: isIP(host) }] : await inTime(net.resolve(host), deadline - Date.now());
    if (!found.length || found.some((a) => !isPublicAddress(a.address))) throw new BlockedAddressError("That address isn't on the public internet.");
    const ask: Ask = { url, to: found.find((a) => a.family === 4) ?? found[0], headers: opts.headers ?? {}, maxBytes: opts.maxBytes ?? MAX_LABEL_BYTES, timeoutMs: deadline - Date.now(), statusOnly: opts.statusOnly ?? false };
    const reply = await inTime(net.ask(ask), deadline - Date.now());
    if (!reply.location) return { status: reply.status, bytes: reply.bytes, finalUrl: url.href };
    url = httpsOnly(new URL(reply.location, url));
  }
  throw new Error("The link redirects too many times.");
}
