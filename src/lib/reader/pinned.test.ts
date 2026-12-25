// @vitest-environment node
import { EventEmitter } from "node:events";
import type { RequestOptions } from "node:https";
import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPublic } from "./safeFetch";

// No network: the real request code runs, with Node's https call swapped for one that writes down what it was asked.
const seen = vi.hoisted((): { url?: URL; options?: unknown; reply: { status: number; headers: Record<string, string>; body: string } } => ({ reply: { status: 200, headers: {}, body: "" } }));
vi.mock("node:https", () => {
  const request = (url: URL, options: unknown, done: (res: unknown) => void) => {
    Object.assign(seen, { url, options });
    const { status, headers, body } = seen.reply;
    return Object.assign(new EventEmitter(), { end: () => done(Object.assign(Readable.from([Buffer.from(body)]), { statusCode: status, headers })) });
  };
  return { request, default: { request } };
});

const checked = { address: "93.184.216.34", family: 4 };
const resolve = vi.fn(async () => [checked]);
const open = (more = {}) => fetchPublic("https://a.test/label.pdf", { timeoutMs: 1000, net: { resolve }, ...more });

describe("the real request goes to the address that was checked", () => {
  beforeEach(() => { resolve.mockClear(); seen.reply = { status: 200, headers: {}, body: "label" }; });

  it("answers Node's own name lookup with that address, so the name is never looked up a second time", async () => {
    expect(Buffer.from((await open()).bytes).toString()).toBe("label");
    const lookup = (seen.options as RequestOptions).lookup as unknown as (h: string, o: { all?: boolean }, done: (...a: unknown[]) => void) => void;
    const one = vi.fn(), all = vi.fn();
    lookup("a.test", {}, one);
    lookup("a.test", { all: true }, all);
    expect(one).toHaveBeenCalledWith(null, checked.address, checked.family);
    expect(all).toHaveBeenCalledWith(null, [checked]);
    expect(resolve).toHaveBeenCalledTimes(1);
    expect(seen.url?.hostname).toBe("a.test"); // the name stays, so the site's certificate is still checked against it
  });

  it("a status-only look never reads the page", async () => {
    seen.reply = { status: 404, headers: {}, body: "not found page" };
    expect(await open({ statusOnly: true })).toMatchObject({ status: 404, bytes: new Uint8Array() });
  });
});
