/**
 * Answer-first timing for the home "Check my plan" box, at 375 and 1440, English + Spanish.
 * A fast visitor: open the page, the moment the box can be used pick the plan with the lowest advertised price, press "Check my plan".
 * Prints three times and fails if any is over its limit:
 *   box   = page open → box visible AND answering input (React running; no load animation may hold it back)  (limit 1.5 s)
 *   press = "Check my plan" pressed → the answer ("really costs X¢") visible                                 (limit 2 s)
 *   total = page open → answer visible (printed only; includes the scripted typing)
 * Also fails if the answer is drawn half-transparent or if any "Reading…/Leyendo…" text sits above it.
 * Optional: WALL=1 also times /wall (owned by the Wattch thread; report only, never fails).
 *   BASE=http://localhost:3113 CHROME_PATH=<Playwright Chromium> node scripts/answer-first.mjs
 */
import { chromium } from "playwright-core";
import { chromePath } from "./browser.mjs";
import { execSync } from "node:child_process";

const BASE = process.env.BASE ?? "http://localhost:3000";
const PRESS_LIMIT_S = 2;
const BOX_LIMIT_S = 1.5;
const want = JSON.parse(execSync("npx tsx scripts/first-screen-data.ts", { encoding: "utf8" }).trim().split("\n").pop());
const SIZES = [
  ["375", { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }],
  ["1440", { viewport: { width: 1440, height: 900 } }],
];
const RUNS = [
  { path: "/", go: /Check my plan/ },
  { path: "/es", go: /Revisar mi plan/ },
];
let failed = 0;
const fail = (msg) => { failed++; console.log("  FAIL", msg); };
const s = (ms) => (ms / 1000).toFixed(2);
const b = await chromium.launch({ executablePath: chromePath() });

for (const [tag, opts] of SIZES) {
  for (const run of RUNS) {
    const w = want.houston;
    const where = `${tag} ${run.path}`;
    const ctx = await b.newContext(opts);
    const pg = await ctx.newPage();
    const tap = (l) => (opts.hasTouch ? l.tap() : l.click());
    const t0 = Date.now();
    await pg.goto(BASE + run.path, { waitUntil: "commit" });
    const box = pg.locator("#check");
    const input = box.locator("input[type=text], input:not([type])").first();
    await input.waitFor({ state: "visible", timeout: 10000 });
    // "usable" = React has attached its handlers to the input (before that, typing shows no plan list)
    await input.evaluate((el) => new Promise((done) => {
      const ready = () => Object.keys(el).some((k) => k.startsWith("__reactProps"));
      const tick = () => (ready() ? done(null) : requestAnimationFrame(tick));
      tick();
    }));
    const tBox = Date.now() - t0;
    await input.fill(w.planName);
    const option = box.locator(".hx-list button", { hasText: w.planName }).first();
    await option.waitFor({ state: "visible", timeout: 10000 });
    await tap(option);
    const go = box.getByRole("button", { name: run.go });
    const tPress0 = Date.now();
    await tap(go);
    const real = box.locator("[data-real]");
    await real.waitFor({ state: "visible", timeout: 10000 });
    const tPress = Date.now() - tPress0;
    const tTotal = Date.now() - t0;
    const look = await real.evaluate((el) => {
      let op = 1;
      for (let n = el; n; n = n.parentElement) op *= Number(getComputedStyle(n).opacity);
      const card = el.closest("[data-result]");
      const before = card ? card.innerText.split(el.innerText)[0] : "";
      return { op, before, text: el.innerText };
    });
    if (!look.text.includes(`${w.cents}¢`)) fail(`${where}: answer "${look.text}" has no ${w.cents}¢`);
    if (look.op < 0.99) fail(`${where}: answer drawn at opacity ${look.op.toFixed(2)} (still animating in)`);
    if (/Reading|Leyendo|Loading|Cargando/i.test(look.before)) fail(`${where}: "${look.before.trim()}" shows above the answer`);
    if (tBox > BOX_LIMIT_S * 1000) fail(`${where}: box took ${s(tBox)} s to show (limit ${BOX_LIMIT_S} s)`);
    if (tPress > PRESS_LIMIT_S * 1000) fail(`${where}: answer took ${s(tPress)} s after the press (limit ${PRESS_LIMIT_S} s)`);
    console.log(`${where}: box ${s(tBox)} s · press → answer ${s(tPress)} s · open → answer ${s(tTotal)} s`);
    await ctx.close();
  }
}

if (process.env.WALL) {
  for (const [tag, opts] of SIZES) {
    const ctx = await b.newContext(opts);
    const pg = await ctx.newPage();
    const t0 = Date.now();
    await pg.goto(BASE + "/wall", { waitUntil: "commit" });
    await pg.getByText(/Reading the fine print/).first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
    const tReading = Date.now() - t0;
    await pg.locator("#answer").waitFor({ state: "visible", timeout: 30000 }).catch(() => {});
    const tAnswer = Date.now() - t0;
    console.log(`${tag} /wall (report only): "Reading the fine print…" at ${s(tReading)} s · #answer visible at ${s(tAnswer)} s`);
    await ctx.close();
  }
}

await b.close();
if (failed) { console.log(`FAIL (${failed})`); process.exit(1); }
console.log("Answer first OK");
