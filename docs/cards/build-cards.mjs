// Builds the GenHacks gallery cards (1600x1000 PNG) from docs/cards/raw/*.png. node docs/cards/build-cards.mjs [only,numbers]
// Numbers are from scripts/headline.ts + refresh-numbers.ts (Dec 22 re-read). Palette + fonts = the live site (globals.css, layout.tsx).
import { fileURLToPath } from "node:url";
import { readFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { chromePath } from "../../scripts/browser.mjs";
const here = fileURLToPath(new URL(".", import.meta.url));
const OUT = fileURLToPath(new URL("../gallery-cards/", import.meta.url));
mkdirSync(OUT, { recursive: true });
const raw = (n) => "data:image/png;base64," + readFileSync(`${here}raw/${n}.png`).toString("base64");
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">`;
const CSS = `*{box-sizing:border-box;margin:0}body{width:1600px;height:1000px;overflow:hidden;font-family:Inter,sans-serif;color:#1b1611}
.card{position:relative;width:1600px;height:1000px;background:#f5efe3;overflow:hidden}.card.dark{background:#1b1611;color:#f5efe3}
.cap{position:absolute;left:160px;top:98px;width:500px;font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:62px;line-height:1.02;letter-spacing:-0.025em}
.sub{position:absolute;left:160px;width:500px;font-size:24px;line-height:1.4;color:#5b5247}
.dark .sub{color:#cfc6b6}
.foot{position:absolute;left:160px;bottom:90px;font-family:'Bricolage Grotesque',sans-serif;font-weight:700;font-size:28px;display:flex;gap:18px;align-items:center}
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
const wide = (n, cap, body) => `<div class="card"><div class="cap" style="width:1280px;font-size:62px;top:98px">${cap}</div>${body}${foot(n)}</div>`;
const cards = {
  "card-01-hook": `<div class="card dark"><div class="sub" style="left:160px;top:90px;font-size:30px;color:#ffcf2e;width:1000px">A modeled Houston home that averages 1,100 kWh a month</div>
    <div style="position:absolute;left:160px;top:139px;font-family:'Bricolage Grotesque';font-weight:800;font-size:476px;line-height:1;letter-spacing:-0.04em" class="volt">$372</div>
    <div class="cap" style="left:160px;top:630px;width:1280px;font-size:56px;color:#f5efe3">more a year on the Houston plan<br>with the lowest advertised price.</div>
    <div class="sub" style="left:160px;top:770px;width:1280px;font-size:24px">Budget Power Prime 12 ranks #69 of 142 plans I could check. Fine print read Dec 22.</div>
    <!-- honesty line: the best plan at 1,100 kWh is a 3-month plan. $146 = lockedCompare() in src/lib/rank.ts on the Dec 22 read
         (lowest advertised price, Prime 12, $1,703 vs True Value 12 $1,557, only plans locked 12+ months); pinned in src/lib/lockedCompare.test.ts -->
    <div class="sub" style="left:160px;top:814px;width:1280px;font-size:24px;color:#ffcf2e">Best plan here is a 3-month deal. 12-month plans only: $146 more.</div>
    <div class="foot" style="color:#f5efe3"><span class="dot"></span>Wattch<i>01 / 10</i></div></div>`,
  // Cards 2 + 9: new home (redesign), shot by raw-new-home.mjs. Card 2's box is a 1504x666 element shot; 3px trimmed top and bottom, border redrawn like the app's.
  "card-02-usage": wide(2, "Pick your usage. Wattch checked 157 of 172 Houston plans.", `<div class="sub" style="top:240px;width:1280px;font-size:26px">172 plans listed. One button: Check my plan.</div>
    <div class="shot" style="left:160px;top:304px;width:1220px;height:544px;border-radius:0;border:5px solid #11110f;background:#fff;box-shadow:12px 12px 0 #11110f"><img src="${raw("check-box")}" style="width:1210px;left:0;top:-2px"></div>`),
  "card-03-wall": std(3, "Every tile is a real plan's fine print being checked.", "A ✓ means my code rebuilt the label's own three prices.", shot("wall-done", [164, 70, 760, 700], 700, 740)),
  // Both pictures are one live screenshot (raw-credit.mjs): Prime 12 at 1,100 kWh with the bill credit line hovered.
  "card-04-proof": std(4, "Hover a bill line. Its number lights up on the label.", "The $125 credit on Prime 12, found in the plan's own fine print.", shot("proof-credit", [772, 572, 370, 121], 700, 740, 210) + `<div class="shot" style="left:160px;top:530px;width:1280px;height:226px;background:#fff"></div><div class="shot" style="left:180px;top:550px;width:1240px;height:186px;border-radius:14px;background:#f5eedb;box-shadow:none"><img src="${raw("proof-credit")}" style="width:2390px;left:-519px;top:-1710px;clip-path:inset(1729px 0 482px 0)"></div>`, 400),
  "card-05-check": std(5, "The AI reads. My code must rebuild the label's prices.", "Three prices per label: 500, 1,000 and 2,000 kWh.", shot("proof", [292, 221, 458, 390], 640, 780)),
  "card-06-how": `<div class="card"><div class="cap" style="width:1280px;font-size:62px;top:98px">AI reads. Code decides. Nothing ranks unless it checks out.</div>
    <div style="position:absolute;left:160px;top:330px;width:1280px;display:flex;gap:20px;align-items:stretch">
    ${[["1", "Power to Choose list", "172 Houston plans"], ["2", "Label PDF", "each plan's fine print"], ["3", "Claude reads it", "pulls out every price and fee"], ["4", "Code checks it", "rebuilds the 3 printed prices to 0.1¢"], ["5", "Rank", "only plans that check out"]].map(([n, t, d], i) =>
      `<div style="flex:1;background:${i === 3 ? "#1b1611" : "#fffaf0"};color:${i === 3 ? "#f5efe3" : "#1b1611"};border-radius:28px;padding:28px 20px;box-shadow:0 2px 4px rgba(27,22,17,.08),0 18px 40px -14px rgba(27,22,17,.28);min-height:330px"><div style="font-family:'JetBrains Mono';font-size:26px;color:${i === 3 ? "#ffcf2e" : "#8a7f70"}">${n}</div><div style="font-family:'Bricolage Grotesque';font-weight:800;font-size:32px;line-height:1.05;margin-top:40px;letter-spacing:-0.02em">${t}</div><div style="font-size:22px;line-height:1.35;margin-top:16px;color:${i === 3 ? "#cfc6b6" : "#5b5247"}">${d}</div></div>`).join("")}</div>
    <div class="sub" style="left:160px;top:720px;width:1280px;font-size:26px">157 of 172 Houston labels passed on the Dec 22 read. 2 did not add up. 13 would not open, so they are not ranked.</div>${foot(6)}</div>`,
  "card-extra-bars": std(0, "Six months a year this home misses the credit.", "The credit needs 999 kWh. Red months fall short. $750 gone.", shot("reveal", [196, 625, 1048, 265], 740, 700)),
  "card-09-phone": std(9, "Your plan's real price, on your phone.", "Prime 12, modeled for a home averaging 1,100 kWh a month. Every page also works in Spanish.", `<div class="shot" style="left:1000px;top:90px;width:392px;height:820px;border-radius:44px;border:12px solid #1b1611"><img src="${raw("phone-result")}" style="width:368px;left:0;top:0"></div>`, 310),
  "card-10-action": wide(10, "Already on a plan? Wattch says switch or wait.", shot("current", [184, 505, 1072, 322], 1280, 160, 330)),
};
// Cards 07 + 08: raw-pages.mjs (switch page) + scripts/ext-live.mjs (extension on live powertochoose.org), both retaken Dec 22.
cards["card-07-switch-kit"] = std(7, "Wattch ends with a switch, not just a number.", "Opens the sign-up page and gives you a checklist.", shot("switch-live", [354, 120, 734, 780], 600, 820, 150));
cards["card-08-extension"] = std(8, "Wattch lives on the state's site too.", "A free Chrome extension adds true monthly cost to Power to Choose.", shot("ext-results-dec22", [437, 140, 760, 640], 640, 800));
const only = process.argv[2]?.split(",");
const b = await chromium.launch({ executablePath: chromePath() });
const pg = await b.newPage({ viewport: { width: 1600, height: 1000 } });
for (const [name, body] of Object.entries(cards)) {
  if (only && !only.some((o) => name.includes(o))) continue;
  await pg.setContent(`<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${CSS}</style></head><body>${body}</body></html>`, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: `${OUT}${name}.png` });
  // Safe-area proof: every text node and image box must sit inside x 160-1440, y 90-910.
  const bad = await pg.evaluate(() => {
    const out = [], r = document.createRange();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode()); ) {
      if (!n.textContent.trim()) continue;
      r.selectNodeContents(n);
      for (const b of r.getClientRects()) if (b.width && (b.left < 159.5 || b.right > 1440.5 || b.top < 89.5 || b.bottom > 910.5)) out.push(`${n.textContent.trim().slice(0, 30)} [${Math.round(b.left)},${Math.round(b.top)} → ${Math.round(b.right)},${Math.round(b.bottom)}]`);
    }
    for (const e of document.querySelectorAll(".shot")) { const b = e.getBoundingClientRect(); if (b.left < 159.5 || b.right > 1440.5 || b.top < 89.5 || b.bottom > 910.5) out.push(`shot [${Math.round(b.left)},${Math.round(b.top)} → ${Math.round(b.right)},${Math.round(b.bottom)}]`); }
    return out;
  });
  console.log("wrote", name, bad.length ? "OUTSIDE SAFE BOX: " + bad.join(" | ") : "safe ok");
  if (name === "card-01-hook") {
    await pg.evaluate(() => { const d = document.createElement("div"); d.style.cssText = "position:absolute;left:160px;top:90px;width:1280px;height:820px;outline:4px dashed #ff2d95;z-index:9"; document.body.appendChild(d); });
    await pg.screenshot({ path: `${OUT}_safe-check.png` });
  }
}
await b.close();
