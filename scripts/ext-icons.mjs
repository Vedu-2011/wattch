/** Makes extension/icons/*.png from src/app/icon.svg. Usage: node scripts/ext-icons.mjs */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const W = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const svg = readFileSync(`${W}/src/app/icon.svg`, "utf8");
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
for (const s of [16, 32, 48, 128]) {
  const p = await b.newPage({ viewport: { width: s, height: s } });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${s}" height="${s}" `)}</body></html>`);
  await p.screenshot({ path: `${W}/extension/icons/icon-${s}.png`, omitBackground: true });
  await p.close();
}
await b.close();
