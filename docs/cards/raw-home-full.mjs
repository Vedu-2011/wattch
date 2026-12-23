// Full-page home (usage picker is below the fold) for card 2. App on :3012.
import { chromium } from "playwright-core";
import { chromePath } from "../../scripts/browser.mjs";
const b = await chromium.launch({ executablePath: chromePath() });
const pg = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await pg.goto("http://localhost:3012/"); await pg.waitForTimeout(3000);
await pg.screenshot({ path: new URL("./raw/home-full.png", import.meta.url).pathname, fullPage: true });
console.log(await pg.evaluate(() => document.body.scrollHeight));
await b.close();
