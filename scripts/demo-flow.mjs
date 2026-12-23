/**
 * The demo flow, start to finish, on an iPhone, an iPad mini and a 1920 projector: home → usage → reveal → plan page → compare →
 * Español → Dallas. Saves screenshots to docs/gallery-final/ and fails on any console error or 4xx/5xx.
 *   npm run build && npx next start -p 3000   then   node scripts/demo-flow.mjs
 */
import { chromium, devices } from "playwright-core";
import { chromePath } from "./browser.mjs";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
// BASE = where the app runs (default :3000). OUT = where screenshots go (default docs/gallery-final).
// DEMO_SIZES=small → 375 and 1440 wide instead of iPhone / iPad mini / 1920.
// The two gaps come from scripts/headline.ts (the single headline), never typed by hand.
const BASE = process.env.BASE ?? "http://localhost:3000";
const D = process.env.OUT ?? "docs/gallery-final";
mkdirSync(D, { recursive: true });
const headlineOut = execSync("npx tsx scripts/headline.ts", { encoding: "utf8" });
const gaps = [...headlineOut.matchAll(/HEADLINE[^\n]*\n[^\n]*\n[^\n]*gap \$(\d+)\/yr/g)].map((m) => m[1]);
if (gaps.length < 2) { console.log("Couldn't read the two gaps from scripts/headline.ts"); process.exit(1); }
const [GAP_HOUSTON, GAP_DALLAS] = gaps;
// Answer first (job 020): "Check my plan" → the answer must show in under 2 s, never behind a loading animation.
const ANSWER_LIMIT_MS = 2000;
const BOX_PLAN = JSON.parse(execSync("npx tsx scripts/first-screen-data.ts", { encoding: "utf8" }).trim().split("\n").pop()).houston.planName;
const delisted = JSON.parse(readFileSync("data/delisted.json", "utf8"));
const delistedId = delisted.houston?.[0]?.id ?? delisted.houston?.[0] ?? null;
const SIZES = process.env.DEMO_SIZES === "small"
  ? [["375", { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }], ["1440", { viewport: { width: 1440, height: 900 } }]]
  : [["iphone", { ...devices["iPhone 13"] }], ["ipad", { ...devices["iPad Mini"] }], ["1920", { viewport: { width: 1920, height: 1080 } }]];
let failed = 0;
const b = await chromium.launch({ executablePath: chromePath() });
for (const [tag, ctxOpts] of SIZES) {
  const ctx = await b.newContext(ctxOpts); const pg = await ctx.newPage();
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => m.type() === "error" && errs.push(m.text() + " @ " + m.location().url + " on " + pg.url()));
  const t0 = Date.now(); pg.on("response", (r) => r.status() >= 400 && errs.push(`HTTP ${r.status()} ${r.url()}`)); const shot = async (n) => { await pg.screenshot({ path: `${D}/${tag}-${n}.png` }); console.log(tag, n, `${((Date.now() - t0) / 1000).toFixed(1)}s`); };
  const tap = (l) => (ctxOpts.hasTouch ? l.tap() : l.click());
  await pg.goto(BASE + "/", { waitUntil: "networkidle" }); await shot("1-home");
  {
    const box = pg.locator("#check");
    await box.getByRole("combobox").fill(BOX_PLAN);
    await tap(box.locator(".hx-list button", { hasText: BOX_PLAN }).first());
    const ta = Date.now();
    await tap(box.getByRole("button", { name: /Check my plan/ }));
    await box.locator("[data-real]").waitFor({ state: "visible", timeout: 10000 });
    const ms = Date.now() - ta;
    console.log(tag, `Check my plan → answer in ${(ms / 1000).toFixed(2)} s`);
    if (ms > ANSWER_LIMIT_MS) errs.push(`answer took ${ms} ms after Check my plan (limit ${ANSWER_LIMIT_MS})`);
    await shot("1b-answer");
    await pg.goto(BASE + "/", { waitUntil: "networkidle" });
  }
  await tap(pg.getByRole("button", { name: /Average home/ }));
  await tap(pg.getByRole("button", { name: /Read every plan/ }));
  await pg.waitForURL(/wall/); await shot("2-reading");
  await pg.waitForFunction((g) => new RegExp("\\$" + g).test(document.body.innerText), GAP_HOUSTON, { timeout: 30000 }); await pg.waitForTimeout(1500); await shot("3-reveal");
  await tap(pg.getByRole("link", { name: /See the math/ }).first()); await pg.waitForURL(/plan\//); await pg.waitForLoadState("networkidle"); await shot("4-plan");
  await pg.goBack(); await pg.waitForLoadState("networkidle");
  await tap(pg.getByRole("link", { name: /Side by side/ }).first()); await pg.waitForURL(/compare/); await pg.waitForLoadState("networkidle"); await shot("5-compare");
  await tap(pg.getByRole("link", { name: /^Español$/ }).first()); await pg.waitForURL(/lang=es/); await pg.waitForLoadState("networkidle"); await shot("6-espanol");
  await pg.goto(BASE + "/", { waitUntil: "networkidle" });
  await tap(pg.getByRole("radio", { name: /Dallas/ }).first()); await pg.waitForTimeout(500); await shot("7-dallas-home");
  await tap(pg.getByRole("button", { name: /Average home/ })); await tap(pg.getByRole("button", { name: /Read every plan/ }));
  await pg.waitForURL(/area=dallas/); await pg.waitForFunction((g) => new RegExp("\\$" + g).test(document.body.innerText), GAP_DALLAS, { timeout: 30000 }); await pg.waitForTimeout(1500); await shot("8-dallas-reveal");
  // a plan that left Power to Choose says so on its page (data/delisted.json), in both languages. Skipped when nothing has left.
  if (delistedId) for (const [q, re] of [["", /No longer on Power to Choose/], ["&lang=es", /Ya no está en Power to Choose/]]) {
    await pg.goto(`${BASE}/plan/${delistedId}?kwh=1100${q}`, { waitUntil: "networkidle" });
    if (!re.test(await pg.locator("main").innerText())) errs.push(`delisted note missing${q}`);
  } else console.log(tag, "no plan has left the list on this read: delisted-note check skipped (covered by unit tests)");
  await shot("9-left-the-list");
  console.log(tag, "errors:", errs.length ? errs.slice(0, 3).join(" | ") : "none");
  failed += errs.length;
  await ctx.close();
}
await b.close();
if (failed) { console.log("FAIL"); process.exit(1); }
console.log("Demo flow OK");
