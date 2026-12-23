// Retakes the two full-page raws for cards 7 + 8 from the local build of main. App on :3012. node docs/cards/raw-pages.mjs
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromePath } from "../../scripts/browser.mjs";
const out = fileURLToPath(new URL("./raw/", import.meta.url));
const B = "http://localhost:3012";
const b = await chromium.launch({ executablePath: chromePath() });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.appendChild(s); }); });
const pg = await ctx.newPage();
await pg.goto(B + "/extension"); await pg.waitForTimeout(3000); await pg.screenshot({ path: out + "extension-live.png" });
await pg.goto(B + "/switch/37797?kwh=1100"); await pg.waitForTimeout(3000); await pg.screenshot({ path: out + "switch-live.png" });
console.log(pg.url());
await b.close();
