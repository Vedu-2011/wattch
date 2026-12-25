/**
 * GenHacks cut: records the screen clips at 1920×1080 with Playwright, timed to his recorded voice (narration.json).
 * markers.json says where each scene starts inside its clip (compose.py cuts there).
 *
 *   run:  node video/genhacks/record.mjs [clip ids…]      clips: wall proof switch extension meter spanish
 *         BASE defaults to the live site. The extension clip runs on the live Power to Choose site.
 *   first: npx tsx scripts/make-synthetic-meter.ts         (the made-up meter file for the meter clip)
 *
 * Provider sign-up pages are never loaded (local stub). Headless, muted, Playwright's own Chromium.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { chromeForTesting, headlessShell } from "./chrome.mjs";
import { film } from "./screencast.mjs";

const ROOT = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const BASE = process.env.BASE ?? "https://getwattch.vercel.app";
const OUT = join(ROOT, "video/work/clips");
const SIZE = { width: 1920, height: 1080 };
const EXT_ZOOM = Number(process.env.EXT_ZOOM ?? 1.7); // Power to Choose is ~1000 px wide; this fills the frame and keeps the small print readable
const EXT_TOP = 170;
const NARR = JSON.parse(readFileSync(join(ROOT, "video/genhacks/narration.json"), "utf8"));
const SCENES = Object.fromEntries(NARR.scenes.map((s) => [s.id, s]));

const CURSOR = () => {
  if (window.speechSynthesis) window.speechSynthesis.speak = () => {}; // never make a sound
  addEventListener("DOMContentLoaded", () => {
    const d = document.createElement("div");
    d.id = "__dot";
    d.style.cssText = "position:fixed;z-index:2147483647;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(255,200,40,.6);box-shadow:0 0 0 3px rgba(30,25,20,.6);pointer-events:none;left:-60px;top:-60px;transition:transform .12s";
    document.documentElement.appendChild(d); // outside <body>, so zooming the page leaves it alone
    addEventListener("mousemove", (e) => { d.style.left = e.clientX + "px"; d.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => { d.style.transform = "scale(.7)"; }, true);
    addEventListener("mouseup", () => { d.style.transform = ""; }, true);
  });
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (t) => { const ms = t - Date.now(); if (ms > 0) await sleep(ms); };
const markers = existsSync(join(OUT, "markers.json")) ? JSON.parse(readFileSync(join(OUT, "markers.json"), "utf8")) : {};
const drift = [];
const MAX_LATE = 700;

/** Plays one scene: runs acts.pre at its start and acts[i] when line i starts, then holds until the scene's planned end. */
async function scene(clip, id, t0, acts = {}) {
  const s = SCENES[id];
  const start = Date.now();
  markers[clip] = { ...(markers[clip] ?? {}), [id]: (start - t0) / 1000 };
  const run = async (k) => { try { await acts[k](); } catch (e) { throw new Error(`${id} ${k}: ${String(e).split("\n")[0]}`); } };
  if (acts.pre) await run("pre");
  for (let i = 0; i < s.lines.length; i++) {
    const late = Date.now() - (start + s.lines[i].at * 1000);
    if (late > 150) drift.push({ ms: late, text: `${id} line ${i}: action ran ${late} ms late` });
    await until(start + s.lines[i].at * 1000);
    if (acts[i]) await run(i);
  }
  const late = Date.now() - (start + s.length * 1000);
  if (late > 150) drift.push({ ms: late, text: `${id} end: ${late} ms late` });
  await until(start + s.length * 1000);
}

/** smooth page scroll to an absolute y over ms (rAF in the page, ease in-out) */
async function scrollToY(pg, y, ms = 900) {
  await pg.evaluate(([to, dur]) => new Promise((done) => {
    const from = scrollY, t0 = performance.now();
    const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
    const step = (now) => { const p = Math.min(1, (now - t0) / dur); scrollTo(0, from + (to - from) * ease(p)); p < 1 ? requestAnimationFrame(step) : done(); };
    requestAnimationFrame(step);
  }), [y, ms]);
}
/** scroll so the element's top sits `top` px below the viewport top */
async function scrollToEl(pg, loc, top = 120, ms = 900) {
  const y = await loc.evaluate((el, t) => el.getBoundingClientRect().top + scrollY - t, top);
  await scrollToY(pg, Math.max(0, y), ms);
}
/** glide the cursor dot onto an element (optionally click) */
async function point(pg, loc, { click = false, steps = 22, dx = 0.5, dy = 0.5 } = {}) {
  const b = await loc.boundingBox({ timeout: 8000 });
  if (!b) throw new Error("not visible: " + loc);
  await pg.mouse.move(b.x + b.width * dx, b.y + b.height * dy, { steps });
  if (click) await pg.mouse.click(b.x + b.width * dx, b.y + b.height * dy);
}
const waitText = (pg, re, timeout = 30000) => pg.waitForFunction((src) => new RegExp(src).test(document.body.innerText), re.source, { timeout });
async function skipReplay(pg) {
  const skip = pg.getByRole("button", { name: /^(Skip|Saltar)$/ });
  if (await skip.isVisible().catch(() => false)) await skip.click();
}
/** Shrinks the page a little and scrolls so the answer AND the whole month chart sit above the caption. */
const zoom = (pg, z) => pg.evaluate((v) => { document.body.style.zoom = v; }, z);
async function frameChart(pg, why, ms = 1000) {
  const y = await why.evaluate((el) => {
    let box = el;
    while (box.getBoundingClientRect().height < 200) box = box.parentElement;
    return box.getBoundingClientRect().bottom + scrollY;
  });
  await scrollToY(pg, Math.max(0, y - 966), ms);
}
const answerBlock = (pg) => pg.getByText(/^\$372$/).first();
/** glide onto the words of an element (not its full box, which can be much wider): the middle, or near the end with end: true */
async function pointText(pg, loc, { steps = 22, end = false, beside = false } = {}) {
  await loc.waitFor({ timeout: 8000 });
  const spot = async () => {
    const r = await loc.evaluate((el) => { const g = document.createRange(); g.selectNodeContents(el); const b = g.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
    if (beside) return [Math.round(r.x + r.w + 26), Math.round(r.y + r.h / 2)]; // next to the words, so the number stays readable
    return [Math.round(end ? r.x + r.w - 40 : r.x + r.w / 2), Math.round(r.y + r.h / 2)];
  };
  let [x, y] = await spot();
  await pg.mouse.move(x, y, { steps });
  // the page can still be settling (scroll, fonts); aim again if the words moved while the dot travelled
  const [x2, y2] = await spot();
  if (Math.abs(x2 - x) + Math.abs(y2 - y) > 6) await pg.mouse.move(x2, y2, { steps: 8 });
  if (process.env.DEBUG_AIM) console.log("aim", end ? "end" : "mid", [x, y], [x2, y2]);
}

// ---------- clips ----------
const CLIPS = {
  // The answer shows first and the tile wall fills in under it.
  async wall(pg, t0) {
    const counter = pg.getByText("checked ✓", { exact: true }).first();
    const lowest = pg.getByText(/^Lowest sticker, Dec 22/).first();
    const why = pg.getByText(/^Why\?/).first();
    await waitText(pg, /\$372/);
    await zoom(pg, 0.9);
    await scene("wall", "s2-wall", t0, {
      pre: async () => { await pg.mouse.move(1500, 200, { steps: 5 }); },
      1: async () => { await scrollToEl(pg, counter, 140, 1100); await point(pg, counter, { steps: 30 }); },
    });
    await scene("wall", "s3-reveal", t0, {
      pre: async () => { await frameChart(pg, why); },
      0: async () => { await pointText(pg, lowest, { steps: 25 }); },
      1: async () => { await point(pg, pg.getByText(/sticker\s+6\.1/).first(), { steps: 20 }); },
      2: async () => { await pointText(pg, why, { steps: 20 }); },
      3: async () => {
        const tag = await pg.getByText(/^credit needs/).first().boundingBox();
        const y = tag ? tag.y - 30 : 880;
        await pg.mouse.move(420, y, { steps: 12 }); await sleep(300); await pg.mouse.move(1450, y, { steps: 60 });
      },
      4: async () => { await pointText(pg, lowest, { steps: 20, end: true }); await sleep(1200); await point(pg, answerBlock(pg), { steps: 20 }); },
    });
  },

  async proof(pg, t0) {
    const lines = pg.locator('li[title="Show this number in the label"]');
    await scene("proof", "s4-proof", t0, {
      pre: async () => { await pg.mouse.move(1200, 200, { steps: 5 }); },
      0: async () => { await point(pg, pg.getByRole("heading", { name: /Does our math match the label/ }), { steps: 25 }); },
      1: async () => { await point(pg, pg.getByText(/^Label says$/).first(), { steps: 20 }); await sleep(500); await pg.mouse.move(735, 490, { steps: 30 }); },
      2: async () => { await point(pg, pg.getByText(/^We get$/).first(), { steps: 20 }); await sleep(600); await point(pg, pg.getByText(/^Verified: all 3/).first(), { steps: 20, dx: 0.2 }); },
      3: async () => { await point(pg, pg.getByText(/157 of 172/).first(), { steps: 25 }); },
      4: async () => {
        const credit = lines.filter({ hasText: /Bill credit/ }).first();
        await scrollToEl(pg, credit, 120, 900);
        await point(pg, credit, { steps: 20, dx: 0.3 });
      },
    });
  },

  async switch(pg, t0) {
    await skipReplay(pg);
    await waitText(pg, /\$372/);
    const btn = pg.getByRole("button", { name: "Switch for me" });
    await scrollToEl(pg, btn, 560, 10);
    await pg.mouse.move(1300, 500);
    await scene("switch", "s5-switch", t0, {
      0: async () => { await point(pg, btn, { steps: 25 }); },
      1: async () => {
        const [popup] = await Promise.all([pg.context().waitForEvent("page"), point(pg, btn, { click: true, steps: 4 })]);
        await popup.close().catch(() => {});
        await pg.waitForURL(/\/switch\/[^/?]+\?.*kit=1/, { timeout: 10000 });
        await pg.waitForLoadState("networkidle");
        await pg.mouse.move(900, 500, { steps: 10 });
      },
      2: async () => { await scrollToEl(pg, pg.getByText(/Check these before you press submit/).first(), 140, 1400); await point(pg, pg.getByText(/Check these before you press submit/).first(), { steps: 20, dx: 0.2 }); },
    });
  },

  async meter(pg, t0) {
    await skipReplay(pg);
    await waitText(pg, /\$372/);
    const open = pg.getByRole("button", { name: /Use my real meter data/ });
    await scrollToEl(pg, open, 300, 10);
    await pg.mouse.move(1300, 400);
    await scene("meter", "s7-meter", t0, {
      pre: async () => { await point(pg, open, { click: true, steps: 18 }); },
      0: async () => {
        await sleep(300);
        await scrollToEl(pg, pg.locator("ol").filter({ hasText: /SmartMeterTexas|Smart Meter Texas/ }).first(), 300, 900);
        await point(pg, pg.locator("ol li").filter({ hasText: /SmartMeterTexas|Export My Report|Submit Update/ }).first(), { steps: 20, dx: 0.2 });
      },
      1: async () => {
        await pg.locator("input[type=file]").setInputFiles(join(ROOT, "test-data/meter/SYNTHETIC-night-heavy-15min.csv"));
        const status = pg.getByRole("status").filter({ hasText: /Using your real meter file/ });
        await status.waitFor({ timeout: 20000 });
        await scrollToEl(pg, status, 200, 900);
        await point(pg, status, { steps: 20, dx: 0.2 });
      },
    });
  },

  async spanish(pg, t0) {
    await skipReplay(pg);
    await waitText(pg, /\$372/);
    await scrollToY(pg, 0, 10);
    await pg.mouse.move(1200, 400);
    await scene("spanish", "s8-spanish", t0, {
      pre: async () => {
        await point(pg, pg.getByRole("link", { name: /^Español$/ }).first(), { click: true, steps: 18 });
        await pg.waitForURL(/lang=es/);
        await waitText(pg, /¿Por qué\?/); // not networkidle: that alone cost half a second of a 2.5 s window
        await skipReplay(pg);
        await zoom(pg, 0.9);
        await frameChart(pg, pg.getByText(/^¿Por qué\?/).first(), 800);
      },
      0: async () => { await point(pg, answerBlock(pg), { steps: 25 }); },
    });
  },
};

// ---------- the extension clip: the LIVE Power to Choose site + the unpacked extension ----------
const PRIME = "36372"; // Budget Power Prime 12, the plan the video opens on
async function recordExtension() {
  const EXT = join(ROOT, "extension");
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "wattch-vid-ext-")), {
    executablePath: chromeForTesting(), headless: true, viewport: SIZE,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, `--window-size=${SIZE.width},${SIZE.height}`, "--mute-audio"],
  });
  await ctx.addInitScript(CURSOR);
  for (const p of ctx.pages()) await p.close().catch(() => {});
  const pg = await ctx.newPage();
  const t0 = Date.now();
  const cut = await film(pg, t0, mkdtempSync(join(tmpdir(), "wattch-vid-frames-")), SIZE);
  const errs = [];
  try {
    pg.setDefaultTimeout(30000);
    await pg.goto("https://www.powertochoose.org/en-us", { waitUntil: "domcontentloaded" });
    await pg.fill("#homezipcode", "77002");
    await sleep(2500);
    await Promise.all([pg.waitForURL(/Results/, { waitUntil: "domcontentloaded" }), pg.getByText("VIEW RESULTS").first().click()]);
    await pg.waitForSelector(".wattch-box");
    // Show All Plans (the site hides bill-credit plans by default), then See all, so "lowest true cost on this page" means the whole list
    const loaded = (min) => pg.waitForFunction((n) => { const r = document.querySelectorAll("input.chkcompare").length; return r >= n && document.querySelectorAll(".wattch-box").length === r; }, min);
    await pg.locator("#rm0").locator("xpath=../div").click();
    await pg.getByText("REFRESH RESULTS").first().click();
    await pg.waitForSelector(`.wattch-box[data-wattch-id="${PRIME}"]`);
    await pg.evaluate(() => { const s = document.querySelector("#pagesize"); s.value = "99999"; if (window.jQuery) window.jQuery(s).trigger("change"); else s.dispatchEvent(new Event("change", { bubbles: true })); });
    await loaded(100);
    await sleep(1500);
    if (!(await pg.locator("#rm0").isChecked())) throw new Error("Show All Plans is not on");
    const box = pg.locator(`.wattch-box[data-wattch-id="${PRIME}"]`);
    const row = pg.locator("tr").filter({ has: box }).last();
    const sticker = row.locator("td.td-price strong.price").first();
    const real = box.locator(".wattch-cost .wattch-note");
    const trap = box.locator(".wattch-trap");
    const seen = [await sticker.innerText(), await real.innerText(), await trap.innerText()].join(" | ");
    console.log("prime 12 live:", seen);
    if (!/6\.1.*12\.9¢ real.*Usage trap/s.test(seen) || (await box.locator(".wattch-best").count())) throw new Error("live row is not what the voice describes: " + seen);
    await zoom(pg, EXT_ZOOM);
    await sleep(300);
    await scrollToEl(pg, row, EXT_TOP, 10);
    const rowX = await row.evaluate((el) => { const r = el.getBoundingClientRect(); return r.x + r.width / 2 - innerWidth / 2; });
    await pg.evaluate((x) => scrollBy(x, 0), Math.max(0, rowX));
    await pg.mouse.move(900, 90);
    await scene("extension", "s6-extension", t0, {
      0: async () => { await sleep(900); await pointText(pg, row.getByText("Prime 12").first(), { steps: 45 }); },
      1: async () => { await pointText(pg, sticker, { beside: true, steps: 18 }); await sleep(750); await pointText(pg, real, { beside: true, steps: 35 }); }, // "every sticker price" … "what you'd really pay"
      2: async () => { await pointText(pg, trap, { beside: true, steps: 25 }); }, // "it flags plans with a usage trap", then hold
    });
    await sleep(500);
  } catch (e) { errs.push(String(e).split("\n")[0]); }
  const src = join(OUT, "extension.new.mp4");
  await cut(src);
  await ctx.close();
  return { src, errs };
}

// ---------- run ----------
const START = { wall: "/wall?kwh=1100", proof: "/plan/36372?kwh=1100", switch: "/wall?kwh=1100", meter: "/wall?kwh=1100", spanish: "/wall?kwh=1100" };
const pick = process.argv.slice(2);
const ids = pick.length ? pick : [...Object.keys(CLIPS), "extension"];
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: headlessShell(), args: ["--mute-audio"] });
let bad = 0;
const good = [];
for (const id of ids) {
  let src, errs = [];
  if (id === "extension") {
    try { ({ src, errs } = await recordExtension()); } catch (e) { errs.push(String(e).split("\n")[0]); }
  } else {
    const ctx = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
    await ctx.route((u) => !u.href.startsWith(BASE), (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>outside site not loaded</p>" }));
    await ctx.addInitScript(CURSOR);
    if (id === "spanish") { const warm = await ctx.newPage(); await warm.goto(`${BASE}${START.spanish}&lang=es`, { waitUntil: "networkidle" }); await warm.close(); } // cached, so the switch is quick on film
    const pg = await ctx.newPage();
    const t0 = Date.now();
    const cut = await film(pg, t0, mkdtempSync(join(tmpdir(), "wattch-vid-frames-")), SIZE);
    pg.on("pageerror", (e) => errs.push(e.message));
    pg.on("response", (r) => r.status() >= 400 && r.url().startsWith(BASE) && errs.push(`HTTP ${r.status()} ${r.url()}`));
    try {
      await pg.goto(BASE + START[id], { waitUntil: "networkidle" });
      await CLIPS[id](pg, t0);
      await sleep(500);
    } catch (e) { errs.push(e instanceof Error ? e.message.split("\n")[0] : String(e)); }
    src = join(OUT, `${id}.new.mp4`);
    await cut(src);
    await ctx.close();
  }
  // an action this late no longer matches the words, so the take is not used
  errs.push(...drift.splice(0).filter((d) => { console.log("drift", d.text); return d.ms > MAX_LATE; }).map((d) => d.text));
  if (src && !errs.length) { renameSync(src, join(OUT, `${id}.mp4`)); good.push(id); } // a failed take stays as <id>.new.mp4, never replaces a good one
  console.log(errs.length ? "FAIL" : "ok  ", id, errs.slice(0, 3).join(" | "));
  bad += errs.length ? 1 : 0;
}
await browser.close();
// merge, so clips can be recorded in separate runs at the same time
const saved = existsSync(join(OUT, "markers.json")) ? JSON.parse(readFileSync(join(OUT, "markers.json"), "utf8")) : {};
for (const id of good) if (markers[id]) saved[id] = markers[id];
writeFileSync(join(OUT, "markers.json"), JSON.stringify(saved, null, 1));
process.exit(bad ? 1 : 0);
