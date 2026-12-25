// Retakes the raws for the wall, three-price check, switch, switch-or-wait, month chart and extension cards from the LIVE site.
// node docs/cards/raw-live.mjs [wall,check,switch,current,months,ext]   Jobs run side by side; a picture is saved only when its numbers are on screen.
// Element boxes go to raw/live-boxes.json so build-cards.mjs crops whole tiles and whole rows. Cards 2 + 5: raw-new-home.mjs. Card 4: raw-credit.mjs.
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromePath } from "../../scripts/browser.mjs";
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const B = "https://getwattch.vercel.app";
const flat = (s) => s.replace(/\s+/g, " ");
const must = (text, parts, where) => { for (const p of parts) if (!flat(text).includes(p)) throw new Error(`${where}: "${p}" is not on screen: ${flat(text).slice(0, 400)}`); };
const file = at("raw/live-boxes.json");
const boxes = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const round = (b) => [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 10) / 10);
const only = process.argv[2]?.split(",");
const b = await chromium.launch({ executablePath: chromePath() });
const open = async (path, opts = {}) => {
  const pg = await b.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2, ...opts });
  await pg.goto(B + path, { waitUntil: "networkidle" });
  await pg.evaluate(() => document.fonts.ready);
  return pg;
};
// Extensions need Playwright's full Chromium build (the headless shell can't load them): the newest one in its cache.
const fullChromium = () => {
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  for (const d of readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n)).sort((x, y) => y.split("-")[1] - x.split("-")[1])) for (const a of ["chrome-mac-arm64", "chrome-mac", "chrome-mac-x64"]) {
    const p = join(cache, d, a, "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (existsSync(p)) return p;
  }
  throw new Error("run: npx playwright install chromium");
};
const jobs = {
  async wall() {
    const pg = await open("/wall?kwh=1100");
    const tiles = pg.locator("div.flip");
    await tiles.first().scrollIntoViewIfNeeded();
    await pg.waitForTimeout(6000);
    const n = await tiles.count();
    must(await pg.locator("body").innerText(), ["157 of 172 checked", "172/172", "157checked"], "wall");
    if (n !== 172) throw new Error(`wall: ${n} tiles`);
    const grid = tiles.first().locator("xpath=..");
    boxes.wallGrid = round(await grid.boundingBox());
    const g = boxes.wallGrid;
    boxes.wallTiles = await tiles.evaluateAll((els, o) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left - o[0], r.top - o[1], r.width, r.height].map((v) => Math.round(v * 10) / 10).concat(e.title); }), g);
    await grid.screenshot({ path: at("raw/wall-tiles.png") });
  },
  async check() {
    const pg = await open("/plan/36372?kwh=1100");
    const h = pg.getByText("Does our math match the label?").first();
    const card = h.locator("xpath=ancestor::*[.//table][1]");
    must(await card.innerText(), ["19.1¢", "6.1¢", "12.1¢", "Verified"], "check");
    await pg.mouse.move(2, 2);
    await card.screenshot({ path: at("raw/check-live.png") });
    boxes.check = round(await card.boundingBox());
  },
  async switch() {
    const pg = await open("/switch/17287?kwh=1100", { viewport: { width: 560, height: 1500 } });
    await pg.waitForTimeout(1500);
    must(await pg.locator("body").innerText(), ["Sustainable Living Bundle - 3", "17287", "$1,331"], "switch");
    await pg.screenshot({ path: at("raw/switch-live.png") });
  },
  async current() {
    const pg = await open("/wall?kwh=1100", { viewport: { width: 1100, height: 1100 } });
    await pg.waitForTimeout(3000);
    await pg.fill("#cur-q", "Prime 12");
    await pg.locator("#cur-q ~ ul button", { hasText: "Budget Power" }).first().click();
    const card = pg.locator("h2", { hasText: "Already on a plan?" }).locator("xpath=..");
    await pg.mouse.move(2, 2);
    await pg.waitForTimeout(500);
    must(await card.innerText(), ["$372", "$75", "$1,703", "$1,331", "3 months", "Switch now", "Sustainable Living Bundle - 3"], "current");
    await card.screenshot({ path: at("raw/current.png") });
    boxes.current = round(await card.boundingBox());
    console.log("current:", flat(await card.innerText()));
  },
  async months() {
    const pg = await open("/plan/36372?kwh=1100");
    const t = await pg.locator("figure div[title$=' kWh']").evaluateAll((e) => e.map((x) => [x.title, x.className.includes("bg-loss")]));
    if (t.length !== 12) throw new Error(`months: ${t.length} bars`);
    boxes.months = t.map(([s, miss]) => ({ m: s.slice(0, 3), kwh: Number(s.split(": ")[1].replace(/[^0-9.]/g, "")), miss }));
    must(await pg.locator("body").innerText(), ["You'd miss it 6 months a year — $750 gone", "$1,703/yr"], "months");
    console.log("months:", JSON.stringify(boxes.months));
  },
  // The shipped extension on the real powertochoose.org, Playwright's own headless Chromium. Read-only: types a ZIP and looks.
  async ext() {
    const EXT = at("../../extension");
    const c = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "wattch-live-")), {
      executablePath: fullChromium(), headless: true, viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2,
      args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
    });
    try {
      const pg = c.pages()[0] ?? (await c.newPage());
      await pg.goto("https://www.powertochoose.org/en-us", { waitUntil: "networkidle" });
      await pg.fill("#homezipcode", "77002");
      await pg.waitForTimeout(2500);
      await Promise.all([pg.waitForURL(/Results/, { timeout: 45000 }), pg.getByText("VIEW RESULTS").first().click()]);
      await pg.waitForLoadState("networkidle");
      await pg.evaluate(() => { const s = document.querySelector("#pagesize"); if (!s) return; s.value = "99999"; if (window.jQuery) window.jQuery(s).trigger("change"); else s.dispatchEvent(new Event("change", { bubbles: true })); });
      await pg.waitForLoadState("networkidle");
      await pg.waitForFunction(() => { const q = (x) => document.querySelectorAll(x).length; return q("input.chkcompare") > 20 && q(".wattch-box") === q("input.chkcompare"); }, null, { timeout: 30000 });
      await pg.waitForTimeout(1000);
      const s = await pg.evaluate(() => { const q = (x) => document.querySelectorAll(x).length; return { rows: q("input.chkcompare"), boxes: q(".wattch-box"), priced: q(".wattch-box[data-wattch-monthly]"), changed: q(".wattch-changed"), best: document.querySelector("tr.wattch-best-row")?.innerText.slice(0, 700) }; });
      console.log("ext:", JSON.stringify(s));
      await pg.evaluate(() => { const tr = document.querySelector("tr.wattch-best-row"); if (tr) window.scrollTo(0, tr.getBoundingClientRect().top + scrollY - 160); });
      await pg.waitForTimeout(800);
      await pg.screenshot({ path: at("raw/ext-live-now.png") });
      if (!s.rows || s.boxes !== s.rows) throw new Error("ext: rows and boxes do not line up");
    } finally { await c.close(); }
  },
};
const res = await Promise.allSettled(Object.entries(jobs).filter(([n]) => !only || only.includes(n)).map(async ([n, f]) => { await f(); return n; }));
await b.close();
writeFileSync(file, JSON.stringify(boxes) + "\n");
for (const r of res) console.log(r.status === "fulfilled" ? "saved " + r.value : "NOT SAVED " + r.reason);
process.exit(res.some((r) => r.status === "rejected") ? 1 : 0);
