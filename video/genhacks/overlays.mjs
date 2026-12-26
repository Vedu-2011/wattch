/**
 * GenHacks cut: renders every still the edit needs as 1920×1080 PNGs into video/work/overlays/
 *   card-open.png, card-end.png        full-frame title cards (opaque)
 *   cap-<scene>-<n>.png                one burned-in caption per narration line (transparent)
 *   note-<scene>-<n>.png               small extra line beside the caption (transparent)
 *   mark-<scene>.png                   yellow outline shown while a frame is held (transparent)
 *   sample.png                         the "made-up sample file" badge shown over the meter upload (transparent)
 * Uses the running app (BASE, default the live site) only for its fonts and colors, so the cards match the site.
 *   run: node video/genhacks/overlays.mjs
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { headlessShell } from "./chrome.mjs";

const ROOT = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const BASE = process.env.BASE ?? "https://getwattch.vercel.app";
const OUT = process.env.OVERLAYS ?? join(ROOT, "video/work/overlays");
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null; // redraw only the stills whose file name matches
const NARR = JSON.parse(readFileSync(process.env.NARR ?? join(ROOT, "video/genhacks/narration.json"), "utf8"));
const CHROME = headlessShell();

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const STYLE = `
  html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; -webkit-font-smoothing: antialiased; }
  body.clear { background: transparent !important; }
  .card { position: absolute; inset: 0; background: #111110; color: #f4f4ef; font-family: var(--font-franklin), system-ui, sans-serif;
          display: flex; flex-direction: column; justify-content: center; padding: 0 160px; }
  .kicker { font-family: var(--font-dm-mono), monospace; font-size: 30px; color: #ffe500; letter-spacing: .02em; margin-bottom: 18px; }
  .big { font-weight: 900; letter-spacing: -0.045em; line-height: .9; color: #ffe500; font-size: 300px; }
  .line { font-weight: 800; letter-spacing: -0.02em; font-size: 72px; line-height: 1.05; margin-top: 26px; max-width: 1500px; }
  .sub { font-family: var(--font-source-serif), Georgia, serif; font-size: 38px; line-height: 1.3; color: #c9c9c0; margin-top: 28px; max-width: 1450px; }
  .mark { background: #ffe500; color: #111110; padding: 0 .12em; }
  .foot { position: absolute; left: 160px; bottom: 90px; font-family: var(--font-dm-mono), monospace; font-size: 26px; color: #9a9a90; }
  .cap { position: absolute; left: 50%; bottom: 56px; transform: translateX(-50%); max-width: 1560px; width: max-content;
         background: rgba(17,17,16,.92); color: #fff; font-family: var(--font-franklin), system-ui, sans-serif; font-weight: 700;
         font-size: 44px; line-height: 1.22; padding: 16px 30px 18px; border-radius: 10px; text-align: center;
         box-shadow: 0 10px 30px rgba(0,0,0,.25); }
  .cap.topright { left: auto; right: 390px; top: 62px; bottom: auto; transform: none; }  /* clear of the page's own heading and the month chart */
  .cap.low { bottom: 24px; }                                                            /* wall + Spanish: one line under the month chart */
  .note { position: absolute; right: 32px; background: rgba(17,17,16,.92); color: #fff; font-family: var(--font-franklin), system-ui, sans-serif;
          font-weight: 600; font-size: 34px; line-height: 1.2; padding: 12px 22px 14px; border-radius: 10px; white-space: pre; box-shadow: 0 10px 30px rgba(0,0,0,.25); }
  .note.top { top: 28px; background: #f4f4ef; color: #111110; }  /* dark page: light box, in the empty corner */
  .note.side { bottom: 56px; }                                  /* light page: in the margin right of the caption */
  .note.above { bottom: 172px; }                                /* same margin, higher: the caption there is too wide to sit beside */
  .outline { position: absolute; box-sizing: border-box; border: 6px solid #ffe500; border-radius: 10px; box-shadow: 0 0 0 3px #111110, 0 12px 30px rgba(0,0,0,.25); }
  .badge { position: absolute; right: 64px; top: 120px; background: #ffe500; color: #111110; font-family: var(--font-franklin), system-ui, sans-serif;
           font-weight: 900; font-size: 46px; padding: 18px 28px; border-radius: 10px; box-shadow: 0 12px 34px rgba(0,0,0,.3); line-height: 1.1; }
  .badge small { display: block; font-weight: 600; font-size: 28px; margin-top: 6px; }
`;

const OPEN = `<div class="card">
  <div class="kicker">HOUSTON · 1,100 kWh A MONTH · PRICES READ DEC 22, 2026</div>
  <div class="big">$372</div>
  <div class="line">more a year, for the plan with the lowest advertised price</div>
  <div class="sub">compared with the best plan for the same home. Same usage, with Houston’s real seasons.</div>
</div>`;

const END = `<div class="card">
  <div class="kicker">WATTCH</div>
  <div class="line" style="font-size:110px;margin-top:0">AI reads. <span class="mark">Code decides.</span></div>
  <div class="sub" style="font-family:var(--font-dm-mono),monospace;color:#f4f4ef;font-size:64px;margin-top:60px">getwattch.vercel.app</div>
  <div class="sub">Chrome extension at /extension · English and Español · free</div>
  <div class="foot">Prices from the Dec 22, 2026 read of every Houston plan label I could open. Made by me, Vedhanth.</div>
</div>`;

const SAMPLE = `<div class="badge">SAMPLE FILE<small>made up for this demo, not a real home</small></div>`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME });
const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await pg.goto(BASE + "/how", { waitUntil: "networkidle" }).catch(() => pg.goto(BASE + "/", { waitUntil: "networkidle" }));
await pg.evaluate(() => document.fonts.ready);

async function shot(name, html, clear) {
  if (ONLY && !ONLY.test(name)) return;
  await pg.evaluate(([h, css, c]) => {
    document.body.className = c ? "clear" : "";
    document.documentElement.style.background = c ? "transparent" : "";
    document.body.innerHTML = `<style>${css}</style>${h}`;
  }, [html, STYLE, clear]);
  await pg.evaluate(() => document.fonts.ready);
  await pg.screenshot({ path: join(OUT, name), omitBackground: clear });
}

await shot("card-open.png", OPEN, false);
await shot("card-end.png", END, false);
await shot("sample.png", SAMPLE, true);
let n = 0;
for (const s of NARR.scenes) if (s.hold?.mark) {
  const [x, y, w, h] = s.hold.mark;
  await shot(`mark-${s.id}.png`, `<div class="outline" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`, true);
}
for (const s of NARR.scenes) {
  if (s.clip.startsWith("card")) continue; // the cards carry their own words
  for (const [i, l] of s.lines.entries()) { await shot(`cap-${s.id}-${i}.png`, `<div class="cap ${l.pos ?? (s.clip === "wall" || s.clip === "spanish" ? "low" : "")}">${esc(l.cap)}</div>`, true); n++;
    if (l.note) await shot(`note-${s.id}-${i}.png`, `<div class="note ${l.note.pos}">${esc(l.note.text)}</div>`, true); }
}
await browser.close();
console.log(`overlays: 2 cards, 1 badge, ${n} captions -> ${OUT}`);
