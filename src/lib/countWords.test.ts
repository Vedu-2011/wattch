import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import raw from "../../data/plans.json";
import rawDallas from "../../data/plans-dallas.json";
import { countBoth, countLine, countShort, notVerified } from "./countWords";

vi.mock("server-only", () => ({}));
const { labelCounts, unrankedPlans } = await import("./plans/data");

const src = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

describe("one count wording everywhere", () => {
  it("labelCounts matches each data file's own counts", () => {
    for (const [area, d] of [["houston", raw], ["dallas", rawDallas]] as const) {
      const c = labelCounts(area);
      expect(c.total).toBe(d.plans.length);
      const k = d.counts as Record<string, number | undefined>; // ingest leaves a key out when its count is 0
      expect(c.verified).toBe(k.verified ?? 0);
      expect(c.unread).toBe(k.unread ?? 0);
      expect(c.mismatch).toBe(k.mismatch ?? 0);
      expect(c.verified + notVerified(c)).toBe(c.total);
    }
  });

  it("builds the full and short lines from the numbers", () => {
    const c = { total: 172, verified: 157, unread: 13, mismatch: 2 };
    expect(countLine(c, "Houston", "en")).toBe("172 Houston plans listed · 157 checked against their own label · 15 not verified (13 could not be read, 2 did not match)");
    expect(countBoth(c, { total: 170, verified: 152, unread: 13, mismatch: 5 }, "en")).toBe("Houston and Dallas–Fort Worth: 157 of 172 checked, 152 of 170 checked.");
    expect(countShort(c, "en")).toBe("157 of 172 checked");
    expect(countLine(c, "Houston", "es")).toBe("172 planes de Houston en el sitio del estado · 157 revisados contra su propia etiqueta · 15 sin verificar (13 no se pudieron leer, 2 no cuadraron)");
    expect(countShort(c, "es")).toBe("157 de 172 revisados");
    expect(countLine({ total: 3, verified: 1, unread: 1, mismatch: 1 }, "Houston", "es")).toContain("(1 no se pudo leer, 1 no cuadró)");
  });

  it("header, home, /how and the share card all read labelCounts — no hand-counted numbers", () => {
    for (const f of ["app/layout.tsx", "components/HomeView.tsx", "app/how/page.tsx", "app/api/card/route.tsx"]) {
      expect(src(f), f).toMatch(/labelCounts\(/);
    }
    for (const f of ["app/layout.tsx", "components/HomeView.tsx", "components/FreshBadge.tsx", "components/HomeHero.tsx"]) {
      expect(src(f), f).not.toMatch(/counts\.verified|labels check out|etiquetas cuadran/);
    }
    expect(src("components/FreshBadge.tsx")).toMatch(/countShort\(/);
    expect(src("components/HomeHero.tsx")).toMatch(/countParts\(/);
  });
});

describe("unrankedPlans", () => {
  it("lists exactly the plans that aren't verified, with a reason and a gap for each mismatch", () => {
    for (const area of ["houston", "dallas"] as const) {
      const list = unrankedPlans(area);
      const c = labelCounts(area);
      expect(list.length).toBe(notVerified(c));
      expect(list.filter((p) => p.reason === "unread").length).toBe(c.unread);
      for (const p of list.filter((x) => x.reason === "mismatch")) {
        expect(p.off!.cents, p.id).toBeGreaterThan(0);
        expect([500, 1000, 2000]).toContain(p.off!.kwh);
      }
    }
  });

  it("Houston's two mismatches: biggest gap from the label's own rows", () => {
    const m = unrankedPlans("houston").filter((p) => p.reason === "mismatch");
    for (const p of m) {
      const rec = raw.plans.find((x) => x.meta.id === p.id)!;
      const worst = Math.max(...rec.check.rows.map((r) => Math.abs(r.printed - r.ours)));
      expect(p.off!.cents).toBeCloseTo(worst, 2);
    }
  });
});
