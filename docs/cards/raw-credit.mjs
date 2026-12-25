// Retakes the raw for card 6 from the LIVE site: Budget Power Prime 12, hovering the bill credit line. node docs/cards/raw-credit.mjs
// Stops without saving unless the only lit number in the label is the $125 credit.
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromePath } from "../../scripts/browser.mjs";
const out = fileURLToPath(new URL("./raw/proof-credit.png", import.meta.url));
const b = await chromium.launch({ executablePath: chromePath() });
// Tall window: the bill and the label fit in one picture. 2x: the label text stays sharp when enlarged.
const pg = await b.newPage({ viewport: { width: 1440, height: 1420 }, deviceScaleFactor: 2 });
await pg.goto("https://getwattch.vercel.app/plan/36372?kwh=1100", { waitUntil: "networkidle" });
await pg.evaluate(() => document.fonts.ready);
const line = pg.locator("li", { hasText: "Bill credit if usage exceeds 999 kWh" }).first();
await line.hover();
await pg.waitForTimeout(1200);
const seen = await pg.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const lit = [...document.querySelectorAll("mark[data-key]")].filter((m) => m.className.includes("font-bold"));
  const on = [...document.querySelectorAll("[data-on]")];
  const label = document.querySelector("mark[data-key]").parentElement;
  return { title: document.querySelector("h1").innerText, lit: lit.map((m) => [m.dataset.key, m.innerText, box(m)]), on: on.map((e) => [e.innerText, box(e)]), label: box(label), scrolled: [scrollY, label.scrollTop] };
});
console.log(JSON.stringify(seen, null, 1));
if (seen.title !== "Prime 12" || seen.lit.length !== 1 || seen.lit[0][1] !== "$125" || seen.on.length !== 1 || !seen.on[0][0].includes("$125.00")) { await b.close(); throw new Error("the $125 credit is not the one lit number: picture not saved"); }
await pg.screenshot({ path: out });
await b.close();
