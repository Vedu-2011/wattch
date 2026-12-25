// Builds the GenHacks gallery cards (1600x1000 PNG) from docs/cards/raw/*.png. node docs/cards/build-cards.mjs [only,numbers]
// Pictures: raw-live.mjs, raw-new-home.mjs, raw-credit.mjs (all from the live site, Dec 25). Numbers: scripts/headline.ts, docs/ACCURACY.md, raw/live-boxes.json (Dec 22 read). Palette + fonts = the live site (globals.css, layout.tsx).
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
const live = JSON.parse(readFileSync(`${here}raw/live-boxes.json`, "utf8"));
/** A window onto a raw picture. imgW = the raw's width and [x, y, w, h] = the crop, in the same unit. width = the size on the card. */
function crop(name, imgW, [x, y, w, h], width, left, top, style = "") {
  const s = width / w;
  return `<div class="shot" style="left:${left}px;top:${top}px;width:${width}px;height:${Math.round(h * s)}px;${style}"><img src="${raw(name)}" style="width:${imgW * s}px;left:${-x * s}px;top:${-y * s}px"></div>`;
}
const shot = (name, box, w, left, top) => crop(name, 1440, box, w, left, top);
const foot = (n) => `<div class="foot"><span class="dot"></span>Wattch<i>${n ? String(n).padStart(2, "0") + " / 12" : "extra"}</i></div>`;
const std = (n, cap, sub, body, subTop = 500) => `<div class="card"><div class="cap">${cap}</div>${sub ? `<div class="sub" style="top:${subTop}px">${sub}</div>` : ""}${body}${foot(n)}</div>`;
const wide = (n, cap, body) => `<div class="card"><div class="cap" style="width:1280px;font-size:62px;top:98px">${cap}</div>${body}${foot(n)}</div>`;
/** Card 3: usage per month as the live /plan/36372?kwh=1100 page draws it. Yellow gets Prime 12's credit, red misses it. */
function monthChart() {
  const H = 380, base = 760, y = (k) => base - (k / 1788) * H;
  if (live.months.filter((m) => m.miss).length !== 6) throw new Error("the months changed: rewrite card 3");
  const bars = live.months.map(({ m, kwh, miss }, i) => {
    const x = 160 + i * 107.6, top = y(kwh), fg = miss ? "#fff" : "#1b1611";
    return `<div style="position:absolute;left:${x}px;top:${top}px;width:96px;height:${base - top}px;border-radius:12px 12px 0 0;background:${miss ? "#b3301d" : "#ffcf2e"};color:${fg};display:flex;align-items:flex-end;justify-content:center;padding-bottom:16px;box-sizing:border-box;font-family:'Bricolage Grotesque';font-weight:800;font-size:31px">${miss ? "$0" : "$125"}</div>
      <div style="position:absolute;left:${x}px;top:${base + 8}px;width:96px;text-align:center;font-weight:600;font-size:25px">${m}</div><div style="position:absolute;left:${x}px;top:${base + 40}px;width:96px;text-align:center;font-family:'JetBrains Mono';font-size:20px;color:#5b5247">${kwh.toLocaleString("en-US")}</div>`;
  }).join("");
  const ly = y(1000);
  return `<div class="sub" style="top:250px;width:1280px;font-size:26px">Prime 12, modeled Houston home that averages 1,100 kWh a month. 6 misses × $125 = $750 a year.</div>${bars}
    <div style="position:absolute;left:160px;top:${ly}px;width:1280px;border-top:4px dashed #1b1611"></div><div style="position:absolute;left:160px;top:${ly - 44}px;font-weight:600;font-size:25px">Credit starts at 1,000 kWh</div>
    <div style="position:absolute;right:160px;bottom:92px;font-size:22px;color:#5b5247">Bar height and small numbers = kWh used that month</div>`;
}
/** Card 8: docs/ACCURACY.md. 255 of 342 = AI reader alone (2 of 3 runs). 309 = live site: Houston 157 of 172 + Dallas 152 of 170. */
function accuracy() {
  const row = (top, name, n, bg, fg) => { const w = Math.round((n / 342) * 1280); return `<div style="position:absolute;left:160px;top:${top}px;font-weight:600;font-size:30px">${name}</div>
    <div style="position:absolute;left:160px;top:${top + 46}px;width:1280px;height:120px;border-radius:18px;background:#e6dcc8"></div>
    <div style="position:absolute;left:160px;top:${top + 46}px;width:${w}px;height:120px;border-radius:18px;background:${bg};color:${fg};display:flex;align-items:center;justify-content:space-between;padding:0 32px;font-family:'Bricolage Grotesque';font-weight:800;font-size:72px;letter-spacing:-0.02em">${((n / 342) * 100).toFixed(1)}%<span style="font-size:36px;letter-spacing:0">${n} of 342 labels</span></div>`; };
  return row(270, "AI alone", 255, "#1b1611", "#f5efe3") + row(490, "Whole pipeline: AI, then my code", 157 + 152, "#ffcf2e", "#1b1611") +
    `<div class="sub" style="top:706px;width:1280px;font-size:26px">Passing means code rebuilds all 3 prices printed on the label, to about a tenth of a cent. Same 342 Houston and Dallas-Fort Worth plans, two separate runs: the AI-only test (passed in at least 2 of 3 reads) and the live site. It proves the price math, not every word.</div>`;
}
/** Card 12: 6 x 3 whole tiles out of the live wall's 12-column grid. */
function wallCrop() {
  const t = (r, c) => live.wallTiles[r * 12 + c], [x, y] = t(0, 2), z = t(2, 7);
  return crop("wall-tiles", live.wallGrid[2], [x - 4, y - 3, z[0] + z[2] - x + 8, z[1] + z[3] - y + 6], 1280, 160, 262, "border-radius:0;box-shadow:none;background:none");
}
const cards = {
  "card-01-hook": `<div class="card dark"><div class="sub" style="left:160px;top:90px;font-size:30px;color:#ffcf2e;width:1000px">A modeled Houston home that averages 1,100 kWh a month</div>
    <div style="position:absolute;left:160px;top:139px;font-family:'Bricolage Grotesque';font-weight:800;font-size:476px;line-height:1;letter-spacing:-0.04em" class="volt">$372</div>
    <div class="cap" style="left:160px;top:630px;width:1280px;font-size:56px;color:#f5efe3">more a year on the Houston plan<br>with the lowest advertised price.</div>
    <div class="sub" style="left:160px;top:770px;width:1280px;font-size:24px">Budget Power Prime 12 ranks #69 of the 142 plans I ranked (157 checked). Fine print read Dec 22.</div>
    <!-- honesty line: the best plan at 1,100 kWh is a 3-month plan. $146 = lockedCompare() in src/lib/rank.ts on the Dec 22 read
         (lowest advertised price, Prime 12, $1,703 vs True Value 12 $1,557, only plans locked 12+ months); pinned in src/lib/lockedCompare.test.ts -->
    <div class="sub" style="left:160px;top:814px;width:1280px;font-size:24px;color:#ffcf2e">Best plan here is a 3-month deal. Only plans locked 12+ months: $146 more.</div>
    <div class="foot" style="color:#f5efe3"><span class="dot"></span>Wattch<i>01 / 12</i></div></div>`,
  "card-02-phone": std(2, "Advertised at 6.1¢. Really 12.9¢.", "Prime 12 from Budget Power, per kWh, for a modeled Houston home that averages 1,100 kWh a month. This is Wattch's answer on a phone.",
    crop("phone-result", 750, [64, 34, 622, 1316], 370, 900, 97, "border-radius:44px;border:12px solid #1b1611;box-sizing:content-box;background:#fff"), 330).replace("font-size:24px", "font-size:26px"),
  "card-03-months": wide(3, "The $125 credit shows up in 6 months.<br>The other 6, you pay full price.", monthChart()),
  // Both pictures are one live screenshot (raw-credit.mjs): Prime 12 at 1,100 kWh with the bill credit line hovered.
  "card-06-proof": std(6, "Hover a bill line. Its number lights up on the label.", "The $125 credit on Prime 12, found in the plan's own fine print.", shot("proof-credit", [772, 572, 370, 121], 700, 740, 210) + `<div class="shot" style="left:160px;top:530px;width:1280px;height:226px;background:#fff"></div><div class="shot" style="left:180px;top:550px;width:1240px;height:186px;border-radius:14px;background:#f5eedb;box-shadow:none"><img src="${raw("proof-credit")}" style="width:2390px;left:-519px;top:-1710px;clip-path:inset(1729px 0 482px 0)"></div>`, 400),
  // Cards 2 + 7: new home (redesign), shot by raw-new-home.mjs. Card 7's box is a 1504x666 element shot; 3px trimmed top and bottom, border redrawn like the app's.
  "card-07-usage": wide(7, "Pick your usage. Wattch checked 157 of 172 Houston plans.", `<div class="sub" style="top:240px;width:1280px;font-size:26px">172 plans listed. One button: Check my plan.</div>
    <div class="shot" style="left:160px;top:304px;width:1220px;height:544px;border-radius:0;border:5px solid #11110f;background:#fff;box-shadow:12px 12px 0 #11110f"><img src="${raw("check-box")}" style="width:1210px;left:0;top:-2px"></div>`),
  "card-08-accuracy": wide(8, "AI alone passed 74.6% of labels.<br>With my code added, 90.4%.", accuracy()),
  // Whole tiles only: columns 3-8 of rows 1-3 of the live wall.
  "card-12-wall": wide(12, "Every plan gets a tile. Green = passed.", `<div class="sub" style="top:180px;width:1280px;font-size:24px">18 of the 172 Houston tiles; 157 passed: my code rebuilt the label's 3 printed prices. "Cliff" is a price jump at a set usage. "Couldn't open" is not ranked. Cents are the energy charge only.</div>` + wallCrop()),
  "card-09-check": std(9, "The AI reads. My code must rebuild the label's prices.", "Prime 12's label prints three prices: at 500, 1,000 and 2,000 kWh. My code got the same three.", crop("check-live", 918, [0, 0, 914, 530], 740, 700, 260), 450),
  "card-10-how": `<div class="card"><div class="cap" style="width:1280px;font-size:62px;top:98px">AI reads. Code decides. Nothing ranks unless it checks out.</div>
    <div style="position:absolute;left:160px;top:330px;width:1280px;display:flex;gap:20px;align-items:stretch">
    ${[["1", "Power to Choose list", "172 Houston plans"], ["2", "Label PDF", "each plan's fine print"], ["3", "Claude reads it", "pulls out every price and fee"], ["4", "Code checks it", "rebuilds the 3 printed prices to 0.1¢"], ["5", "Rank", "only plans that check out"]].map(([n, t, d], i) =>
      `<div style="flex:1;background:${i === 3 ? "#1b1611" : "#fffaf0"};color:${i === 3 ? "#f5efe3" : "#1b1611"};border-radius:28px;padding:28px 20px;box-shadow:0 2px 4px rgba(27,22,17,.08),0 18px 40px -14px rgba(27,22,17,.28);min-height:330px"><div style="font-family:'JetBrains Mono';font-size:26px;color:${i === 3 ? "#ffcf2e" : "#8a7f70"}">${n}</div><div style="font-family:'Bricolage Grotesque';font-weight:800;font-size:32px;line-height:1.05;margin-top:40px;letter-spacing:-0.02em">${t}</div><div style="font-size:22px;line-height:1.35;margin-top:16px;color:${i === 3 ? "#cfc6b6" : "#5b5247"}">${d}</div></div>`).join("")}</div>
    <div class="sub" style="left:160px;top:720px;width:1280px;font-size:26px">157 of 172 Houston labels passed on the Dec 22 read. 2 did not add up. 13 could not be read. Those 15 are not ranked.</div>${foot(10)}</div>`,
  "card-11-action": wide(11, "Already on a plan?<br>Wattch says switch or wait.", `<div class="sub" style="top:240px;width:1280px;font-size:26px">At 1,100 kWh a month: leaving Prime 12 costs $75, and the savings pay it back in 3 months.</div>` + crop("current", 1060, [2, 2, 1056, 372], 1280, 160, 340)),
};
// Same plan the site calls best for this home, Sustainable Living Bundle - 3 (plan 17287): live /switch/17287?kwh=1100, cut at box edges.
cards["card-05-switch-kit"] = wide(5, "It ends with a checklist, not just a number.", crop("switch-live", 1120, [16, 352, 1088, 1131], 610, 160, 205) + crop("switch-live", 1120, [36, 1490, 1048, 1014], 640, 800, 205, "border-radius:0"));
// The shipped extension on the live powertochoose.org, Dec 25: two whole plan rows (phone numbers cropped out).
cards["card-04-extension"] = std(4, "Wattch lives on the state's site too.", "A free Chrome extension adds the true monthly cost of plans it has checked to Power to Choose. Lowest here: $111 a month.", crop("ext-live-now", 1440, [438, 160, 628, 539], 760, 680, 170), 330);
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
