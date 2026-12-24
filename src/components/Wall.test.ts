import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { LAST_TILE_MS, revealOrder } from "./Wall";

describe("wall reveal timing", () => {
  const plans = Array.from({ length: 172 }, (_, i) => ({ id: `p${i}`, readMs: (i * 7919) % 5000 }));

  it("turns the fastest real read first and the slowest last", () => {
    const order = revealOrder(plans);
    expect(order[0].id).toBe(plans.reduce((a, b) => (b.readMs < a.readMs ? b : a)).id);
    expect(order.at(-1)!.id).toBe(plans.reduce((a, b) => (b.readMs > a.readMs ? b : a)).id);
    for (let i = 1; i < order.length; i++) expect(order[i].at).toBeGreaterThanOrEqual(order[i - 1].at);
  });

  it("starts at once and puts the last tile at LAST_TILE_MS", () => {
    const order = revealOrder(plans);
    expect(order[0].at).toBe(0);
    expect(order.at(-1)!.at).toBeCloseTo(LAST_TILE_MS);
  });

  it("is done within 1.5 s, and nothing on the wall is animated on its own (no flips, stamps or scan lines)", () => {
    expect(LAST_TILE_MS).toBeLessThanOrEqual(1500);
    const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
    const wall = readFileSync(path.resolve(__dirname, "Wall.tsx"), "utf8");
    for (const gone of ["flip-inner", "stamp", "scanline", "walk"]) {
      expect(css).not.toContain(`.${gone}`);
      expect(wall).not.toMatch(new RegExp(`className=[^>]*\\b${gone}\\b`));
    }
  });

  it("copes with one plan and none", () => {
    expect(revealOrder([{ id: "a", readMs: 3 }])).toEqual([{ id: "a", at: 0 }]);
    expect(revealOrder([])).toEqual([]);
  });
});
