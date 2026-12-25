// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ReadError, readDirect } from "./fetchEfl";

const site = vi.hoisted(() => ({ status: 200 }));
vi.mock("./safeFetch", () => ({ fetchPublic: async (url: string) => ({ status: site.status, bytes: new Uint8Array(), finalUrl: url }) }));

describe("what a provider's site answered", () => {
  it("not found is gone, too many asks or trouble on its side is busy, a refusal is neither", async () => {
    for (const [status, gone, busy] of [[404, true, false], [410, true, false], [429, false, true], [500, false, true], [503, false, true], [403, false, false]] as const) {
      site.status = status;
      const e = await readDirect("https://a.test/label.pdf").catch((x: unknown) => x);
      expect(e, String(status)).toBeInstanceOf(ReadError);
      expect(e, String(status)).toMatchObject({ gone, busy });
    }
  });
});
