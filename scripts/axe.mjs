// Accessibility check: runs axe-core on every page in headless Chrome (server must be running on :3000).
// Then, with motion ON: text contrast on the home page through its whole scroll (the pinned 3-step scene only exists
// with motion), and chart words axe can't decide (SVG text over a tinted band), judged from the pixels behind them.
// Usage: node scripts/axe.mjs [baseUrl]   — prints serious/critical issues per page; exit 1 if any.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { chromePath } from "./browser.mjs";

const require = createRequire(import.meta.url);
const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const base = process.argv[2] ?? process.env.BASE ?? "http://localhost:3000";
const pages = ["/", "/plan/39294?kwh=1100", "/plan/39294?kwh=1100&lang=es", "/es", "/wall?kwh=1100", "/wall?kwh=1100&lang=es", "/plan/33633?kwh=1100", "/plan/36599?kwh=1100", "/compare?a=37797&b=33633&kwh=1100", "/traps", "/demo", "/how", "/sources", "/privacy", "/privacy?lang=es", "/wall?kwh=1100&area=dallas", "/remind?end=2027-03-14", "/remind?end=2020-01-01", "/remind?end=2027-03-14&lang=es", "/traps?area=dallas", "/plan/33633?kwh=1100&lang=es", "/plan/17283?kwh=1100&area=dallas&lang=es", "/compare?a=37797&b=33633&kwh=1100&lang=es", "/traps?lang=es", "/how?lang=es", "/sources?lang=es", "/research", "/es/research", "/no-such-page", "/extension", "/extension?lang=es", "/switch/37797?kwh=1100", "/switch/37797?kwh=1100&lang=es", "/compare?a=17283&b=33631&kwh=1100&lang=es", "/wall?kwh=1100&m=700.650.700.850.1200.1500.1700.1800.1400.1000.750.700&lang=es", "/plan/34725?kwh=1100&m=700.650.700.850.1200.1500.1700.1800.1400.1000.750.700&t=110.110.110.110.110.110.110.110.110.110.110.110-150.150.150.150.150.150.150.150.150.150.150.150-220.220.220.220.220.220.220.220.220.220.220.220-280.280.280.280.280.280.280.280.280.280.280.280", "/plan/34725?kwh=1100&m=700.650.700.850.1200.1500.1700.1800.1400.1000.750.700&t=110.110.110.110.110.110.110.110.110.110.110.110-150.150.150.150.150.150.150.150.150.150.150.150-220.220.220.220.220.220.220.220.220.220.220.220-280.280.280.280.280.280.280.280.280.280.280.280&lang=es", "/compare?a=34725&b=33633&kwh=1100&m=700.650.700.850.1200.1500.1700.1800.1400.1000.750.700&t=110.110.110.110.110.110.110.110.110.110.110.110-150.150.150.150.150.150.150.150.150.150.150.150-220.220.220.220.220.220.220.220.220.220.220.220-280.280.280.280.280.280.280.280.280.280.280.280"];
const browser = await chromium.launch({ executablePath: chromePath() });
let bad = 0;
const TABS = 4; // pages checked side by side; most of the time is waiting for a page to go quiet

async function checkPage(w, path) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, reducedMotion: "reduce" });
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.addScriptTag({ content: axeSrc });
  const res = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations
    .map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, eg: v.nodes[0]?.target?.join(" ") })));
  const serious = res.filter((v) => v.impact === "serious" || v.impact === "critical");
  bad += serious.length;
  console.log(w, path, serious.length ? "" : "ok", res.map((v) => `${v.impact}:${v.id}×${v.n} (${v.eg})`).join(" | "));
  await page.close();
}

/** Text contrast only: what axe is sure fails, plus the chart words it could not decide. */
const contrast = (page) => page.evaluate(async () => {
  const r = await window.axe.run(document, { runOnly: ["color-contrast"], resultTypes: ["violations", "incomplete"] });
  const nodes = (k) => r[k].flatMap((v) => v.nodes.map((n) => ({ at: n.target.join(" "), ratio: n.any[0]?.data?.contrastRatio })));
  return { fails: nodes("violations"), undecided: nodes("incomplete").map((n) => n.at), unsure: nodes("incomplete").map((n) => n.at).filter((s) => document.querySelector(s)?.matches("svg text")) };
});

/** Brightness (WCAG relative luminance) of every pixel in a picture, darkest first. */
const brightness = (page, png) => page.evaluate(async (b64) => {
  const im = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" }));
  const g = new OffscreenCanvas(im.width, im.height).getContext("2d");
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data;
  const out = [];
  for (let i = 0; i < d.length; i += 4) {
    out.push([0.2126, 0.7152, 0.0722].reduce((sum, w, c) => {
      const v = d[i + c] / 255;
      return sum + w * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0));
  }
  return out.sort((a, b) => a - b);
}, png.toString("base64"));
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const at = (sorted, share) => sorted[Math.floor(sorted.length * share)];

/** Contrast of one flat-colored SVG word against the pixels really behind it: a picture with the
 *  chart text hidden, compared with the word's own color. The worst tenth decides, so one grid line can't. */
async function wordRatio(page, selector) {
  const word = page.locator(selector).first();
  const hide = await page.addStyleTag({ content: "svg text { fill: transparent !important; }" });
  const back = await brightness(page, await word.screenshot());
  await hide.evaluate((s) => s.remove());
  const ink = await word.evaluate((e) => {
    const g = new OffscreenCanvas(1, 1).getContext("2d");
    g.fillStyle = getComputedStyle(e).fill;
    g.fillRect(0, 0, 1, 1);
    return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).reduce((sum, c, i) => {
      const v = c / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0);
  });
  return at(back.map((b) => ratio(ink, b)).sort((a, b) => a - b), 0.1);
}

const motionPage = (w) => browser.newPage({ viewport: { width: w, height: 900 }, reducedMotion: "no-preference" });

async function checkHomeInMotion(w, path) {
  const page = await motionPage(w);
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.addScriptTag({ content: axeSrc });
  if (w >= 1024) await page.waitForSelector("[data-steps].is-pinned"); // no pinned scene = this check would prove nothing
  const found = new Map();
  const unjudged = new Set(); // text over gradients: axe can't decide, so say how much was not judged
  const stepsSeen = new Set();
  for (let last = -1, y = 0; y !== last;) {
    await page.waitForTimeout(900); // smooth scroll and the 240 ms step color change are over
    const { fails, undecided } = await contrast(page);
    for (const f of fails) found.set(f.at, f.ratio);
    undecided.forEach((u) => unjudged.add(u));
    stepsSeen.add(await page.evaluate(() => document.querySelector("[data-step].is-on")?.getAttribute("data-step")));
    last = y;
    y = await page.evaluate(() => { window.scrollBy({ top: innerHeight * 0.7, behavior: "instant" }); return Math.round(scrollY); });
  }
  if (w >= 1024 && !["0", "1", "2"].every((s) => stepsSeen.has(s))) { bad++; console.log(w, path, `motion: only saw steps ${[...stepsSeen]}`); }
  bad += found.size;
  console.log(w, path, "motion on, whole scroll", found.size ? [...found].map(([at, r]) => `color-contrast ${r} (${at})`).join(" | ") : "ok", `(axe could not decide ${unjudged.size} texts over gradients or layers)`);
  await page.close();
}

async function checkChartWords(w, path) {
  const page = await motionPage(w);
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.addScriptTag({ content: axeSrc });
  await page.waitForSelector(".cliff-chart text"); // the plan page streams in after its loading screen
  const { unsure } = await contrast(page);
  const low = [];
  for (const at of unsure) { const r = await wordRatio(page, at); if (r < 4.5) low.push(`color-contrast ${r.toFixed(2)} (${at})`); }
  if (!unsure.length) low.push("no chart words found to judge");
  bad += low.length;
  console.log(w, path, `chart words (${unsure.length})`, low.length ? low.join(" | ") : "ok");
  await page.close();
}

/** The peach glow at the screen edge is painted over the text and axe can't see it. It is strongest on narrow laptops,
 *  so read the first 40 px of each waiting step title off the screen itself (large text: 3:1). */
async function checkStepsUnderGlow(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: "no-preference" });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForSelector("[data-steps].is-pinned");
  const top = await page.evaluate(() => document.querySelector("[data-steps]").getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top + 40);
  await page.waitForTimeout(1500);
  const low = [];
  const titles = await page.locator("[data-step]:not(.is-on) .hx-step-title").all();
  for (const t of titles) {
    const box = await t.boundingBox();
    // thin columns, each against its own paper: the glow fades fast, so one wide strip would hide the worst letter edge
    let r = Infinity;
    for (let x = 0; x < 40; x += 4) {
      const px = await brightness(page, await page.screenshot({ clip: { x: Math.round(box.x) + x, y: box.y, width: 4, height: box.height } }));
      r = Math.min(r, ratio(at(px, 0.02), at(px, 0.9)));
    }
    if (r < 3) low.push(`${r.toFixed(2)} (${(await t.textContent()).slice(0, 30)})`);
  }
  if (titles.length !== 2) low.push(`expected 2 waiting titles, saw ${titles.length}`);
  bad += low.length;
  console.log(w, "/", "waiting steps under the edge glow", low.length ? low.join(" | ") : "ok");
  await page.close();
}

const jobs = [() => checkStepsUnderGlow(1024, 768), ...[375, 1440].flatMap((w) => [
  ...["/", "/es"].map((p) => () => checkHomeInMotion(w, p)),
  ...["/plan/33633?kwh=1100", "/plan/33633?kwh=1100&lang=es"].map((p) => () => checkChartWords(w, p)),
  ...pages.map((p) => () => checkPage(w, p)),
])];
await Promise.all(Array.from({ length: TABS }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
process.exit(bad ? 1 : 0);
