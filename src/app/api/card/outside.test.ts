// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { CARD_WORDS } from "@/lib/cardWords";
import { clientPlans } from "@/lib/plans/data";
import { AREAS, type Area } from "@/lib/plans/ptc";
import { GET } from "./route";

vi.mock("server-only", () => ({}));
const real = globalThis.fetch;
afterEach(() => vi.unstubAllGlobals());

/** Draws one card and lists every outside address the picture maker asked for (data: addresses are its own built-in parts). */
async function draw(qs: string) {
  const outside: string[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (/^(data|file):/.test(url)) return real(input, init);
    outside.push(url);
    return Promise.reject(new Error("offline"));
  });
  const res = await GET(new Request(`http://localhost/api/card?${qs}`));
  const png = await res.arrayBuffer().then((b) => new Uint8Array(b), () => new Uint8Array());
  return { outside, isPng: png[0] === 0x89 && png[1] === 0x50 };
}

describe("/api/card", () => {
  it.each(["", "kwh=1100&lang=es", "plan=33633&kwh=1100"])("draws ?%s without asking any other server for anything", async (qs) => {
    expect(await draw(qs)).toEqual({ outside: [], isPng: true });
  }, 30_000);

  it("uses only plain letters the built-in font has, in every plan name and every card word", () => {
    const words = Object.values(CARD_WORDS).flatMap((w) => Object.values(w)).map(String).join("")
      + (Object.keys(AREAS) as Area[]).flatMap((a) => clientPlans(a).map((p) => p.planName + p.provider)).join("");
    expect([...new Set(words)].filter((c) => !/[\n\x20-\x7e\u00a0-\u017f\u2010-\u2026]/.test(c))).toEqual([]);
  });
});
