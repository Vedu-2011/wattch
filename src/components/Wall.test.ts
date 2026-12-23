import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { GAP_COUNT_MS, LAST_TILE_MS, revealOrder } from "./Wall";

const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");
const ms = (re: RegExp) => Number(css.match(re)?.[1]);

describe("wall reveal timing", () => {
  const plans = Array.from({ length: 172 }, (_, i) => ({ id: `p${i}`, readMs: (i * 7919) % 5000 }));

  it("flips the fastest real read first and the slowest last", () => {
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

  it("finishes every animation (last flip + its ✓ stamp, and the count-up) within 1.5 s", () => {
    const flip = ms(/\.flip-inner \{ transition: transform (\d+)ms/);
    const stampDur = ms(/\.stamp \{ animation: stamp (\d+)ms/);
    const stampDelay = ms(/\.stamp \{ animation: stamp \d+ms (\d+)ms/);
    expect(flip).toBeGreaterThan(0);
    expect(stampDur).toBeGreaterThan(0);
    expect(LAST_TILE_MS + Math.max(flip, stampDelay + stampDur)).toBeLessThanOrEqual(1500);
    expect(GAP_COUNT_MS).toBeLessThanOrEqual(1500);
  });

  it("copes with one plan and none", () => {
    expect(revealOrder([{ id: "a", readMs: 3 }])).toEqual([{ id: "a", at: 0 }]);
    expect(revealOrder([])).toEqual([]);
  });
});
