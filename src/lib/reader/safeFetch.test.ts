import { gzipSync } from "node:zlib";
import { Readable } from "node:stream";
import type { IncomingMessage } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { isPublicAddress } from "./publicAddress";
import { type Ask, BlockedAddressError, MAX_REDIRECTS, type Reply, fetchPublic, readBody } from "./safeFetch";

// No network: the name lookup and the request are stand-ins.
const PUBLIC = [{ address: "93.184.216.34", family: 4 }];
const file = (status = 200): Reply => ({ status, location: null, bytes: new Uint8Array([1, 2, 3]) });
const go = (to: string): Reply => ({ status: 302, location: to, bytes: new Uint8Array() });
const run = (url: string, ask: (a: Ask) => Promise<Reply>, resolve = async () => PUBLIC, more = {}) => fetchPublic(url, { timeoutMs: 1000, net: { ask, resolve }, ...more });

describe("isPublicAddress", () => {
  it("refuses private, local, cloud-settings, shared and example addresses", () => {
    for (const a of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.9.9", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
      "::1", "::", "fe80::1", "fc00::1", "fd12::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::", "2001:db8::1", "2001::1", "not-an-address", ""]) {
      expect(isPublicAddress(a), a).toBe(false);
    }
  });
  it("allows ordinary public addresses", () => {
    for (const a of ["93.184.216.34", "172.32.0.1", "2606:4700:4700::1111", "2a00:1450:4001:81b::200e"]) expect(isPublicAddress(a), a).toBe(true);
  });
});

describe("fetchPublic", () => {
  it("returns the file, its status and where it ended up", async () => {
    const ask = vi.fn(async (a: Ask) => (a.url.pathname === "/s" ? go("https://b.test/label.pdf") : file()));
    expect(await run("https://a.test/s", ask)).toMatchObject({ status: 200, finalUrl: "https://b.test/label.pdf" });
    expect(ask.mock.calls[1][0].to).toEqual(PUBLIC[0]); // the request goes to the address that was checked
  });
  it("never asks a name that points at a private address, even when only one of its addresses is private", async () => {
    const ask = vi.fn(async () => file());
    for (const address of ["127.0.0.1", "169.254.169.254", "::1"]) {
      await expect(run("https://a.test/x", ask, async () => [...PUBLIC, { address, family: address.includes(":") ? 6 : 4 }])).rejects.toThrow(BlockedAddressError);
    }
    expect(ask).not.toHaveBeenCalled();
  });
  it("checks every redirect: a public site can't send it to a private address", async () => {
    for (const to of ["https://127.0.0.1/", "https://169.254.169.254/latest/meta-data/", "https://[::1]/", "http://10.0.0.1/", "https://2130706433/", "https://0x7f.1/"]) {
      const ask = vi.fn(async () => go(to));
      await expect(run("https://a.test/x", ask), to).rejects.toThrow(BlockedAddressError);
      expect(ask).toHaveBeenCalledTimes(1);
    }
  });
  it("refuses other protocols, other ports and links with a sign-in in them; plain http is asked for over https", async () => {
    const ask = vi.fn(async (a: Ask) => { void a; return file(); });
    for (const u of ["ftp://a.test/x", "file:///etc/passwd", "https://a.test:8080/x", "https://me:pw@a.test/x"]) await expect(run(u, ask), u).rejects.toThrow(BlockedAddressError);
    expect(ask).not.toHaveBeenCalled();
    await run("http://a.test/x", ask);
    expect(ask.mock.calls[0][0].url.href).toBe("https://a.test/x");
  });
  it("gives up on a redirect loop and on a site that never answers", async () => {
    const loop = vi.fn(async () => go("https://a.test/x"));
    await expect(run("https://a.test/x", loop)).rejects.toThrow(/too many times/);
    expect(loop).toHaveBeenCalledTimes(MAX_REDIRECTS + 1);
    await expect(run("https://a.test/x", () => new Promise(() => {}), undefined, { timeoutMs: 40 })).rejects.toThrow(/too long/);
    await expect(run("https://a.test/x", async () => file(), () => new Promise(() => {}), { timeoutMs: 40 })).rejects.toThrow(/too long/);
  });
});

describe("readBody: one size limit", () => {
  const res = (chunks: Buffer[], headers = {}) => Object.assign(Readable.from(chunks), { headers }) as unknown as IncomingMessage;
  it("stops at the limit, whether the size is announced, hidden or zipped", async () => {
    await expect(readBody(res([Buffer.alloc(10)], { "content-length": "999999" }), 100)).rejects.toThrow(/too big/);
    await expect(readBody(res([Buffer.alloc(60), Buffer.alloc(60)]), 100)).rejects.toThrow(/too big/);
    await expect(readBody(res([gzipSync(Buffer.alloc(100_000))], { "content-encoding": "gzip" }), 5000)).rejects.toThrow();
  });
  it("reads a normal file, zipped or not", async () => {
    expect(Buffer.from(await readBody(res([Buffer.from("ab"), Buffer.from("c")]), 100)).toString()).toBe("abc");
    expect(Buffer.from(await readBody(res([gzipSync("label")], { "content-encoding": "gzip" }), 100)).toString()).toBe("label");
  });
});
