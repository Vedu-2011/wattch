/**
 * Saves a fresh copy of the real Power to Choose results page ("See all" plans) for one ZIP, with scripts and inline
 * event handlers stripped so the copy can't run anything. The table markup is untouched.
 * Usage: node scripts/ptc-save.mjs [zip] [out.html]   (defaults: 77002, test-data/ptc/results-77002.html)
 * Read-only on the live site: types a ZIP, opens the results, picks "show all", saves the page. Then run
 * `node scripts/ext-check.mjs`, which reads that file and prints how many plans changed price.
 */
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const ZIP = process.argv[2] ?? "77002";
const OUT = process.argv[3] ?? join(ROOT, `test-data/ptc/results-${ZIP}.html`);
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("https://www.powertochoose.org/en-us", { waitUntil: "networkidle" });
await page.fill("#homezipcode", ZIP);
await page.waitForTimeout(2500);
await Promise.all([page.waitForURL(/Results/, { timeout: 60000 }), page.getByText("VIEW RESULTS", { exact: false }).first().click()]);
await page.waitForLoadState("networkidle");
await page.evaluate(() => {
  const s = document.querySelector("#pagesize");
  if (!s) return;
  s.value = "99999";
  if (window.jQuery) window.jQuery(s).trigger("change");
  else s.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.waitForLoadState("networkidle");
await page.waitForTimeout(6000);
const rows = await page.evaluate(() => document.querySelectorAll("input.chkcompare").length);
let html = await page.content();
html = html.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+="[^"]*"/gi, "").replace(/\son[a-z]+='[^']*'/gi, "");
await browser.close();
if (rows < 20) {
  console.error(`Only ${rows} plan rows on the page, so I did not save it (the site may have changed or blocked the visit).`);
  process.exit(1);
}
writeFileSync(OUT, html);
console.log(`saved ${rows} plan rows for ZIP ${ZIP} at ${new Date().toISOString()} → ${OUT}`);
