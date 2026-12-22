// Builds the GenHacks gallery cards (1600x1000 PNG) from docs/cards/raw/*.png. node docs/cards/build-cards.mjs [only,numbers]
// Numbers are from scripts/headline.ts + refresh-numbers.ts (Dec 19 re-read). Palette + fonts = the live site (globals.css, layout.tsx).
import { fileURLToPath } from "node:url";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
const here = fileURLToPath(new URL(".", import.meta.url));
const OUT = fileURLToPath(new URL("../gallery-cards/", import.meta.url));
mkdirSync(OUT, { recursive: true });
const raw = (n) => "data:image/png;base64," + readFileSync(`${here}raw/${n}.png`).toString("base64");
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">`;
const CSS = `*{box-sizing:border-box;margin:0}body{width:1600px;height:1000px;overflow:hidden;font-family:Inter,sans-serif;color:#1b1611}
.card{position:relative;width:1600px;height:1000px;background:#f5efe3;overflow:hidden}.card.dark{background:#1b1611;color:#f5efe3}
.cap{position:absolute;left:84px;top:96px;width:560px;font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:74px;line-height:1.02;letter-spacing:-0.025em}
.sub{position:absolute;left:84px;width:540px;font-size:24px;line-height:1.4;color:#5b5247}
.dark .sub{color:#cfc6b6}
.foot{position:absolute;left:84px;bottom:56px;font-family:'Bricolage Grotesque',sans-serif;font-weight:700;font-size:28px;display:flex;gap:18px;align-items:center}
.foot i{font-style:normal;font-family:'JetBrains Mono',monospace;font-weight:400;font-size:20px;color:#8a7f70}
.dot{width:16px;height:16px;border-radius:50%;background:#ffcf2e;display:inline-block}
.shot{position:absolute;overflow:hidden;border-radius:28px;box-shadow:0 2px 4px rgba(27,22,17,.08),0 28px 60px -16px rgba(27,22,17,.34);background:#fffaf0}
.shot img{position:absolute;display:block}
.volt{color:#ffcf2e}.over{color:#b3301d}`;
function shot(name, [cx, cy, cw, ch], w, left, top) {
  const s = w / cw, h = Math.round(ch * s);
  if (top == null) top = Math.round((1000 - h) / 2) - 20;
  return `<div class="shot" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px"><img src="${raw(name)}" style="width:${1440 * s}px;left:${-cx * s}px;top:${-cy * s}px"></div>`;
}
const foot = (n) => `<div class="foot"><span class="dot"></span>Wattch<i>${n ? String(n).padStart(2, "0") + " / 10" : "extra"}</i></div>`;
const std = (n, cap, sub, body, subTop = 500) => `<div class="card"><div class="cap">${cap}</div>${sub ? `<div class="sub" style="top:${subTop}px">${sub}</div>` : ""}${body}${foot(n)}</div>`;
const wide = (n, cap, body) => `<div class="card"><div class="cap" style="width:1432px;font-size:70px;top:84px">${cap}</div>${body}${foot(n)}</div>`;
const cards = {
  "card-01-hook": `<div class="card dark"><div class="sub" style="left:96px;top:110px;font-size:30px;color:#ffcf2e;width:1000px">A typical 1,100 kWh Houston home</div>
    <div style="position:absolute;left:84px;top:150px;font-family:'Bricolage Grotesque';font-weight:800;font-size:520px;line-height:1;letter-spacing:-0.04em" class="volt">$381</div>
    <div class="cap" style="left:96px;top:700px;width:1450px;font-size:68px;color:#f5efe3">more a year on the plan Texas lists first.</div>
    <div class="sub" style="left:96px;top:880px;width:1300px;font-size:24px">Simple Saver 3 ranks #61 of 126 plans I could check. Fine print read Dec 19.</div>
    <div class="foot" style="left:auto;right:84px;color:#f5efe3"><span class="dot"></span>Wattch<i>01 / 10</i></div></div>`,
  "card-02-usage": std(2, "Pick your usage. Wattch has read every Houston plan.", "172 plans listed. One button: Read every plan.", shot("home", [777, 365, 500, 365], 860, 690)),
  "card-03-wall": std(3, "Every tile is a real plan's fine print being checked.", "A ✓ means my code rebuilt the label's own three prices.", shot("wall-done", [164, 70, 760, 700], 800, 740)),
  "card-04-proof": std(4, "Hover a bill line. The exact fine print lights up.", "The $125 credit is on the label. Here is where.", shot("proof", [766, 512, 382, 115], 800, 720, 270) + shot("proof", [308, 682, 820, 213], 800, 716, 540)),
  "card-05-check": std(5, "The AI reads. My code must rebuild the label's prices.", "Three prices per label: 500, 1,000 and 2,000 kWh.", shot("proof", [292, 221, 458, 390], 640, 880)),
  "card-06-how": `<div class="card"><div class="cap" style="width:1432px;font-size:78px">AI reads. Code decides. Nothing ranks unless it checks out.</div>
    <div style="position:absolute;left:84px;top:380px;width:1432px;display:flex;gap:26px;align-items:stretch">
    ${[["1", "Power to Choose list", "172 Houston plans"], ["2", "Label PDF", "each plan's fine print"], ["3", "Claude reads it", "pulls out every price and fee"], ["4", "Code checks it", "rebuilds the 3 printed prices to 0.1¢"], ["5", "Rank", "only plans that check out"]].map(([n, t, d], i) =>
      `<div style="flex:1;background:${i === 3 ? "#1b1611" : "#fffaf0"};color:${i === 3 ? "#f5efe3" : "#1b1611"};border-radius:28px;padding:30px 26px;box-shadow:0 2px 4px rgba(27,22,17,.08),0 18px 40px -14px rgba(27,22,17,.28);min-height:330px"><div style="font-family:'JetBrains Mono';font-size:26px;color:${i === 3 ? "#ffcf2e" : "#8a7f70"}">${n}</div><div style="font-family:'Bricolage Grotesque';font-weight:800;font-size:38px;line-height:1.05;margin-top:46px;letter-spacing:-0.02em">${t}</div><div style="font-size:22px;line-height:1.35;margin-top:16px;color:${i === 3 ? "#cfc6b6" : "#5b5247"}">${d}</div></div>`).join("")}</div>
    <div class="sub" style="left:84px;top:760px;width:1432px;font-size:28px">141 of 172 Houston labels passed on the Dec 19 read. 4 did not add up. 27 would not open, so they are not ranked.</div>${foot(6)}</div>`,
  "card-extra-bars": std(0, "Six months a year this home misses the credit.", "The credit needs 1,000 kWh. Red months fall short. $750 gone.", shot("reveal", [196, 625, 1048, 265], 880, 660)),
  "card-09-phone": std(9, "The whole answer fits on a phone.", "Built at 375 px first. Every page also works in Spanish.", `<div class="shot" style="left:1010px;top:70px;width:410px;height:860px;border-radius:58px;border:12px solid #1b1611"><img src="${raw("phone")}" style="width:386px;left:0;top:0"></div>`),
  "card-10-action": wide(10, "Already on a plan? Wattch says switch or wait.", shot("current", [184, 505, 1072, 307], 1432, 84, 350)),
};
// Cards 07 + 08 come from the LIVE site (docs/gallery/live-dec20, shot Dec 20 after the release merge).
cards["card-07-switch-kit"] = std(7, "Wattch ends with a switch, not just a number.", "\"Switch for me\" opens the provider's sign-up page and gives you a checklist, so you sign up for the plan you saw.", shot("switch-live", [354, 120, 734, 780], 640, 900, 90));
cards["card-08-extension"] = std(8, "Wattch lives on the state's site too.", "A free Chrome extension puts each plan's true monthly cost under the sticker price on Power to Choose.", shot("extension-live", [290, 370, 860, 530], 860, 690));
const only = process.argv[2]?.split(",");
const b = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
const pg = await b.newPage({ viewport: { width: 1600, height: 1000 } });
for (const [name, body] of Object.entries(cards)) {
  if (only && !only.some((o) => name.includes(o))) continue;
  await pg.setContent(`<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${CSS}</style></head><body>${body}</body></html>`, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: `${OUT}${name}.png` });
  console.log("wrote", name);
}
await b.close();
