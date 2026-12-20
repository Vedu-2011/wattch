/**
 * The extension on the LIVE Power to Choose site (read-only: types a ZIP, opens the results, looks).
 * Checks every plan row gets a Wattch box and saves the gallery shots docs/gallery/ext-results.png + ext-trap.png.
 * Usage: node scripts/ext-live.mjs [zip]   (the offline check with exact numbers is scripts/ext-check.mjs)
 */
import { chromium } from "playwright-core";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const EXT = join(ROOT, "extension");
const ZIP = process.argv[2] ?? "77002";

function chromeForTesting() {
  if (process.env.CHROME_FOR_TESTING) return process.env.CHROME_FOR_TESTING;
  const cache = join(process.env.HOME, "Library/Caches/ms-playwright");
  const dirs = readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const d of dirs) for (const arch of ["chrome-mac-arm64", "chrome-mac", "chrome-mac-x64"]) {
    const p = join(cache, d, arch, "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (existsSync(p)) return p;
  }
  throw new Error("Chrome for Testing not found. Run: npx playwright install chromium");
}

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "wattch-live-")), {
  executablePath: chromeForTesting(),
  headless: true,
  viewport: { width: 1440, height: 900 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto("https://www.powertochoose.org/en-us", { waitUntil: "networkidle" });
await page.fill("#homezipcode", ZIP);
await page.waitForTimeout(2500);
await Promise.all([page.waitForURL(/Results/, { timeout: 60000 }), page.getByText("VIEW RESULTS", { exact: false }).first().click()]);
await page.waitForLoadState("networkidle");
// show every plan, the way a shopper scrolling the whole list would see them
await page.evaluate(() => {
  const s = document.querySelector("#pagesize");
  if (!s) return;
  s.value = "99999";
  if (window.jQuery) window.jQuery(s).trigger("change");
  else s.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.waitForLoadState("networkidle");
await page.waitForTimeout(6000);
const stats = await page.evaluate(() => ({
  rows: document.querySelectorAll("input.chkcompare").length,
  boxes: document.querySelectorAll(".wattch-box").length,
  priced: document.querySelectorAll(".wattch-box[data-wattch-monthly]").length,
  changed: document.querySelectorAll(".wattch-box.wattch-changed").length,
  traps: [...document.querySelectorAll(".wattch-trap")].map((b) => b.closest(".wattch-box").getAttribute("data-wattch-id")),
}));
console.log(JSON.stringify(stats));
const ok = stats.rows > 0 && stats.boxes === stats.rows && stats.priced > 0;
console.log(ok ? "PASS  every live plan row got a Wattch box" : "FAIL  live rows and Wattch boxes don't line up");

await page.evaluate(() => {
  const tr = document.querySelector("tr.wattch-best-row") ?? document.querySelector(".wattch-box")?.closest("tr");
  if (tr) window.scrollTo(0, tr.getBoundingClientRect().top + window.scrollY - 160);
});
await page.waitForTimeout(800);
await page.screenshot({ path: join(ROOT, "docs/gallery/ext-results.png") });
if (stats.traps.length) {
  await page.evaluate(() => {
    const trap = document.querySelector(".wattch-box:not(.wattch-changed) .wattch-trap") ?? document.querySelector(".wattch-trap");
    const tr = trap.closest("tr");
    window.scrollTo(0, tr.getBoundingClientRect().top + window.scrollY - 420);
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(ROOT, "docs/gallery/ext-trap.png") });
}
console.log("saved docs/gallery/ext-results.png" + (stats.traps.length ? " + ext-trap.png" : ""));
await ctx.close();
process.exit(ok ? 0 : 1);
