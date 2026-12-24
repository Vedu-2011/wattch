/**
 * First-screen check (home), at 375 and 1440, in English and Spanish, plus Dallas–Fort Worth:
 * the headline, the sentence, the "Try it on this plan" button and the basis line fit the first screen, and one click on that
 * button shows the headline plan's real result. Then the "Check my plan" box one scroll down:
 * type the plan with the lowest advertised price, pick it at 1,100 kWh, press "Check my plan" and expect, on the same page,
 * its real ¢/kWh, its sticker, "about $<gap>" a year more, and a "Switch for me" button. Also checks "Just shopping".
 * Every expected value comes from scripts/first-screen-data.ts (same code + data as the site), never typed here.
 * Prints the time from opening the page to each result card (target: under 10 s). Fails on console errors or 4xx/5xx.
 *   BASE=http://localhost:3113 node scripts/first-screen.mjs
 */
import { chromium } from "playwright-core";
import { chromePath } from "./browser.mjs";
import { execSync } from "node:child_process";

const BASE = process.env.BASE ?? "http://localhost:3000";
const TARGET_SECONDS = 10;
const want = JSON.parse(execSync("npx tsx scripts/first-screen-data.ts", { encoding: "utf8" }).trim().split("\n").pop());
const SIZES = [
  ["375", { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }],
  ["1440", { viewport: { width: 1440, height: 900 } }],
];
const RUNS = [
  { lang: "en", path: "/", area: "houston", tryIt: /Try it on this plan/, go: /Check my plan/, shop: /Just shopping/ },
  { lang: "es", path: "/es", area: "houston", tryIt: /Pruébalo con este plan/, go: /Revisar mi plan/, shop: /Solo estoy viendo/ },
  { lang: "en", path: "/?area=dallas", area: "dallas", tryIt: /Try it on this plan/, go: /Check my plan/, shop: /Just shopping/ },
];
let failed = 0;
const fail = (msg) => { failed++; console.log("  FAIL", msg); };
const usd = (n) => `$${n.toLocaleString("en-US")}`;
/** The honesty line must match lockedCompare() word for word, or be absent when the best plan lasts 12+ months. */
const checkNote = async (box, expected, where) => {
  const note = box.locator('[data-testid="short-term"]');
  const got = (await note.count()) ? (await note.innerText()).replace(/\s+/g, " ") : null;
  if (expected ? !got?.startsWith(expected) : got) fail(`${where}: honesty line is "${got}", expected "${expected}"`);
};
/** A result card shows the plan's real price, its sticker, the yearly gap, the Switch button and the honesty line. */
const checkResult = async (box, w, lang, where) => {
  const real = await box.locator("[data-real]").innerText();
  const saves = await box.locator("[data-saves]").innerText().catch(() => "");
  if (!real.includes(`${w.cents}¢`)) fail(`${where}: real price "${real}" has no ${w.cents}¢`);
  if (!real.includes(`${w.sticker}¢`)) fail(`${where}: real price "${real}" has no sticker ${w.sticker}¢`);
  if (!saves.includes(usd(w.gap))) fail(`${where}: savings "${saves}" has no ${usd(w.gap)}`);
  if (!(await box.getByRole("button", { name: want.button[lang] }).isVisible())) fail(`${where}: no "${want.button[lang]}" button`);
  await checkNote(box, w.note[lang], where);
};
const b = await chromium.launch({ executablePath: chromePath() });
for (const [tag, opts] of SIZES) {
  for (const run of RUNS) {
    const w = want[run.area];
    const where = `${tag} ${run.path}`;
    const ctx = await b.newContext(opts);
    const pg = await ctx.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    pg.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    pg.on("response", (r) => r.status() >= 400 && errs.push(`HTTP ${r.status()} ${r.url()}`));
    const tap = (l) => (opts.hasTouch ? l.tap() : l.click());
    const checkTime = (secs, what) => { if (secs > TARGET_SECONDS) fail(`${where}: ${what} took ${secs.toFixed(1)} s (target under ${TARGET_SECONDS} s)`); };
    const t0 = Date.now();
    await pg.goto(BASE + run.path, { waitUntil: "domcontentloaded" });

    // the whole ask is on the first screen, no scrolling, and the plan's own label is in view next to it (phones: its top)
    const first = pg.locator("#try");
    const go = first.getByRole("button", { name: run.tryIt });
    // ?area=dallas is read in the browser: wait for that city's headline before measuring
    await first.locator("h1", { hasText: usd(w.gap) }).waitFor({ state: "visible", timeout: 5000 });
    await go.waitFor({ state: "visible" });
    const height = opts.viewport.height;
    for (const [what, l] of [["headline", first.locator("h1")], ["sentence", first.locator(".hx-what")], ["button", go], ["basis line", first.locator(".hx-sub")]]) {
      const r = await l.boundingBox();
      if (!r || r.y < 0 || r.y + r.height > height) fail(`${where}: ${what} not fully on the first screen (bottom ${r && Math.round(r.y + r.height)}px)`);
    }
    const pic = await first.locator(".hx-show").boundingBox();
    if (!pic || (opts.hasTouch ? pic.y > height - 200 : pic.y + pic.height > height)) fail(`${where}: the label is too low (top ${pic && Math.round(pic.y)}px)`);
    // phones: the bottom button must not cover the first screen while its own button is there
    await pg.waitForTimeout(300);
    if (await pg.locator(".fixed.bottom-0 button").count()) fail(`${where}: the sticky button covers the first screen`);
    const h1 = await first.locator("h1").innerText();
    if (!h1.includes(usd(w.gap))) fail(`${where}: headline "${h1}" has no ${usd(w.gap)}`);

    // one click: the real result for the plan in the headline, marked as a sample
    const tTry = Date.now();
    await tap(go);
    await first.locator("[data-result]").waitFor({ state: "visible", timeout: 5000 });
    const tryMs = Date.now() - tTry;
    const trySecs = (Date.now() - t0) / 1000;
    await checkResult(first, w, run.lang, `${where} (try it)`);
    const sample = await first.locator("[data-sample]").innerText();
    if (!sample.includes(w.planName)) fail(`${where}: sample line "${sample}" does not name ${w.planName}`);
    checkTime(trySecs, "one-click result");
    console.log(`${where}: one click → real result in ${tryMs} ms, ${trySecs.toFixed(1)} s after opening the page`);

    // your own plan, in the box one scroll down, from a fresh page
    const t1 = Date.now();
    await pg.goto(BASE + run.path, { waitUntil: "domcontentloaded" });
    const box = pg.locator("#check");
    const input = box.locator("input[type=text], input:not([type])").first();
    await input.waitFor({ state: "visible" });
    await input.click();
    await input.pressSequentially(w.planName, { delay: 20 });
    await tap(box.locator(".hx-list button", { hasText: w.planName }).first());
    if (!(await box.getByRole("radio", { name: /1,100/ }).isChecked())) fail(`${where}: 1,100 kWh is not the default chip`);
    await tap(box.getByRole("button", { name: run.go }));
    const result = box.locator("[data-result]");
    await result.waitFor({ state: "visible", timeout: 5000 });
    const secs = (Date.now() - t1) / 1000;
    await checkResult(box, w, run.lang, where);
    if (new URL(pg.url()).pathname !== new URL(BASE + run.path).pathname) fail(`${where}: the page changed (${pg.url()})`);
    checkTime(secs, "result");
    console.log(`${where}: ${w.provider} · ${w.planName} → ${w.cents}¢ (sticker ${w.sticker}¢), $${w.gap} more · time to result ${secs.toFixed(1)} s`);

    // "Just shopping": straight to the best plan + Switch for me
    await pg.goto(BASE + run.path, { waitUntil: "domcontentloaded" });
    const shop = box.getByRole("button", { name: run.shop });
    await shop.waitFor({ state: "visible" });
    const t2 = Date.now();
    await tap(shop);
    await result.waitFor({ state: "visible", timeout: 5000 });
    if (!(await box.getByRole("button", { name: want.button[run.lang] }).isVisible())) fail(`${where}: shopping shows no Switch for me`);
    await checkNote(box, w.shopNote[run.lang], `${where} (shopping)`);
    console.log(`${where}: just shopping → best plan in ${((Date.now() - t2) / 1000).toFixed(1)} s after the tap`);
    if (errs.length) fail(`${where}: ${errs.slice(0, 3).join(" | ")}`);
    await ctx.close();
  }
}
await b.close();
if (failed) { console.log(`FAIL (${failed})`); process.exit(1); }
console.log("First screen OK");
