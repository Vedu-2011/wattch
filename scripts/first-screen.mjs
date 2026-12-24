/**
 * First-screen check (home "Check my plan" box), at 375 and 1440, in English and Spanish, plus Dallas–Fort Worth:
 * type the plan with the lowest advertised price, pick it at 1,100 kWh, press "Check my plan" and expect, on the same page,
 * its real ¢/kWh, its sticker, "about $<gap>" a year more, and a "Switch for me" button. Also checks "Just shopping".
 * Every expected value comes from scripts/first-screen-data.ts (same code + data as the site), never typed here.
 * Prints the time from opening the page to the result card (target: under 10 s). Fails on console errors or 4xx/5xx.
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
  { lang: "en", path: "/", area: "houston", go: /Check my plan/, shop: /Just shopping/ },
  { lang: "es", path: "/es", area: "houston", go: /Revisar mi plan/, shop: /Solo estoy viendo/ },
  { lang: "en", path: "/?area=dallas", area: "dallas", go: /Check my plan/, shop: /Just shopping/ },
];
let failed = 0;
const fail = (msg) => { failed++; console.log("  FAIL", msg); };
/** The honesty line must match lockedCompare() word for word, or be absent when the best plan lasts 12+ months. */
const checkNote = async (box, expected, where) => {
  const note = box.locator('[data-testid="short-term"]');
  const got = (await note.count()) ? (await note.innerText()).replace(/\s+/g, " ") : null;
  if (expected ? !got?.startsWith(expected) : got) fail(`${where}: honesty line is "${got}", expected "${expected}"`);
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
    const t0 = Date.now();
    await pg.goto(BASE + run.path, { waitUntil: "domcontentloaded" });
    const box = pg.locator("#check");
    const input = box.locator("input[type=text], input:not([type])").first();
    await input.waitFor({ state: "visible" });
    // the whole box is on the first screen, no scrolling
    const r = await box.boundingBox();
    if (!r || r.y + r.height > opts.viewport.height) fail(`${where}: box not fully on the first screen (bottom ${r && Math.round(r.y + r.height)}px)`);
    await input.click();
    await input.pressSequentially(w.planName, { delay: 20 });
    await tap(box.locator(".hx-list button", { hasText: w.planName }).first());
    if (!(await box.getByRole("radio", { name: /1,100/ }).isChecked())) fail(`${where}: 1,100 kWh is not the default chip`);
    await tap(box.getByRole("button", { name: run.go }));
    const result = box.locator("[data-result]");
    await result.waitFor({ state: "visible", timeout: 5000 });
    const secs = (Date.now() - t0) / 1000;
    const real = await box.locator("[data-real]").innerText();
    const saves = await box.locator("[data-saves]").innerText().catch(() => "");
    if (!real.includes(`${w.cents}¢`)) fail(`${where}: real price "${real}" has no ${w.cents}¢`);
    if (!real.includes(`${w.sticker}¢`)) fail(`${where}: real price "${real}" has no sticker ${w.sticker}¢`);
    if (!saves.includes(`$${w.gap.toLocaleString("en-US")}`)) fail(`${where}: savings "${saves}" has no $${w.gap}`);
    if (!(await box.getByRole("button", { name: want.button[run.lang] }).isVisible())) fail(`${where}: no "${want.button[run.lang]}" button`);
    await checkNote(box, w.note[run.lang], where);
    if (new URL(pg.url()).pathname !== new URL(BASE + run.path).pathname) fail(`${where}: the page changed (${pg.url()})`);
    if (secs > TARGET_SECONDS) fail(`${where}: result took ${secs.toFixed(1)} s (target under ${TARGET_SECONDS} s)`);
    console.log(`${where}: ${w.provider} · ${w.planName} → ${w.cents}¢ (sticker ${w.sticker}¢), $${w.gap} more · time to result ${secs.toFixed(1)} s`);

    // "Just shopping": straight to the best plan + Switch for me
    await pg.goto(BASE + run.path, { waitUntil: "domcontentloaded" });
    const shop = box.getByRole("button", { name: run.shop });
    await shop.waitFor({ state: "visible" });
    const t1 = Date.now();
    await tap(shop);
    await result.waitFor({ state: "visible", timeout: 5000 });
    if (!(await box.getByRole("button", { name: want.button[run.lang] }).isVisible())) fail(`${where}: shopping shows no Switch for me`);
    await checkNote(box, w.shopNote[run.lang], `${where} (shopping)`);
    console.log(`${where}: just shopping → best plan in ${((Date.now() - t1) / 1000).toFixed(1)} s after the tap`);
    if (errs.length) fail(`${where}: ${errs.slice(0, 3).join(" | ")}`);
    await ctx.close();
  }
}
await b.close();
if (failed) { console.log(`FAIL (${failed})`); process.exit(1); }
console.log("First screen OK");
