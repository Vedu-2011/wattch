import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chromePath as untyped } from "../../scripts/browser.mjs";

const chromePath = untyped as (env: Record<string, string | undefined>, wanted: string) => string | undefined;

/** A pretend Playwright cache holding these headless builds; an unfinished one has no program inside. */
function cache(builds: Record<string, boolean>) {
  const root = mkdtempSync(join(tmpdir(), "wattch-browsers-"));
  for (const [rev, whole] of Object.entries(builds)) {
    const dir = join(root, `chromium_headless_shell-${rev}`, "chrome-headless-shell-mac-arm64");
    mkdirSync(dir, { recursive: true });
    if (whole) writeFileSync(join(dir, "chrome-headless-shell"), "");
  }
  return { root, wanted: join(root, "chromium-1194", "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium") };
}

describe("which browser the scripts use", () => {
  it("CHROME_PATH wins; then the build Playwright asks for; then the newest complete one in its cache", () => {
    const has = cache({ 1194: true, 1260: true });
    expect(chromePath({ CHROME_PATH: "/my/browser" }, has.wanted)).toBe("/my/browser");
    expect(chromePath({}, has.wanted)).toBeUndefined();
    const other = cache({ 999: true, 1260: true, 1300: false });
    expect(chromePath({}, other.wanted)).toContain(join(other.root, "chromium_headless_shell-1260"));
    const broken = cache({ 1194: false, 1260: true });
    expect(chromePath({}, broken.wanted)).toContain(join(broken.root, "chromium_headless_shell-1260"));
    expect(chromePath({}, cache({}).wanted)).toBeUndefined();
    expect(chromePath({}, "/no/such/cache/chromium-1194/chrome")).toBeUndefined();
  });

  it("no script names the real Chrome app", () => {
    for (const dir of ["scripts", "docs/cards"]) {
      for (const f of readdirSync(dir).filter((n) => n.endsWith(".mjs"))) {
        const src = readFileSync(join(dir, f), "utf8");
        expect(src, f).not.toMatch(/\/Applications\/Google Chrome\.app|channel:\s*["']chrome/);
        if (src.includes("chromium.launch(")) expect(src, f).toMatch(/chromePath\(\)/);
      }
    }
  });
});
