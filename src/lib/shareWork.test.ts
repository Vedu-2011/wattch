import { describe, expect, it, vi } from "vitest";
import { shareWork } from "./shareWork";

describe("shareWork", () => {
  it("does the work once per key until the time is up, for answers and for failures", async () => {
    let clock = 0;
    const s = shareWork<string>(1000, () => clock);
    const good = vi.fn(async () => "ok"), bad = vi.fn(async () => { throw new Error("down"); });
    expect(await Promise.all([s.get("a", good), s.get("a", good), s.get("b", good)])).toEqual(["ok", "ok", "ok"]);
    expect(good).toHaveBeenCalledTimes(2);
    await expect(s.get("c", bad)).rejects.toThrow("down");
    await expect(s.get("c", bad)).rejects.toThrow("down");
    expect(bad).toHaveBeenCalledTimes(1);
    clock = 1000;
    await s.get("a", good);
    expect(good).toHaveBeenCalledTimes(3);
  });
});
