// Retakes the finished wall (all tiles settled). App on :3012.
import { chromium } from "playwright-core";
import { chromePath } from "../../scripts/browser.mjs";
const b = await chromium.launch({ executablePath: chromePath() });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.appendChild(s); }); });
const pg = await ctx.newPage();
await pg.goto("http://localhost:3012/wall?kwh=1100"); await pg.waitForTimeout(5500);
await pg.screenshot({ path: new URL("./raw/wall-mid.png", import.meta.url).pathname });
await pg.waitForTimeout(14000); await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(1500);
await pg.screenshot({ path: new URL("./raw/wall-done.png", import.meta.url).pathname });
await b.close();
