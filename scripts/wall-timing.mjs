/**
 * How fast the /wall answer shows: time from navigation to the answer heading (h2 in #answer) being visible, inside the
 * first screen, with the final gap number on screen. 375 and 1440 wide, 3 runs each (a fresh tab each time, so the
 * replay plays). Fails if any run takes 2 s or more. Run it on a production build:
 *   npm run build && npx next start -p 3000   then   node scripts/wall-timing.mjs
 * BASE=https://getwattch.vercel.app to time the live site. SHOTS=<dir> saves a screenshot per size at 1.5 s.
 */
import { chromium } from "playwright-core";
import { chromePath } from "./browser.mjs";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3000";
const PATH = process.env.WALL_PATH ?? "/wall?kwh=1100";
const LIMIT_MS = 2000;
const RUNS = Number(process.env.RUNS ?? 3);
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const SIZES = [
  ["375", { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }],
  ["1440", { viewport: { width: 1440, height: 900 } }],
];

const b = await chromium.launch({ executablePath: chromePath() });
let failed = 0;
for (const [tag, opts] of SIZES) {
  const times = [];
  for (let run = 0; run < RUNS; run++) {
    const ctx = await b.newContext(opts);
    const pg = await ctx.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    const t0 = Date.now();
    await pg.goto(BASE + PATH, { waitUntil: "commit" });
    // visible = laid out, not transparent, top edge inside the first screen; and the big number has finished counting
    await pg.waitForFunction(() => {
      const h = document.querySelector("#answer h2");
      if (!h) return false;
      const r = h.getBoundingClientRect();
      if (r.height === 0 || r.top < 0 || r.bottom > window.innerHeight) return false;
      const sec = document.getElementById("answer");
      if (Number(getComputedStyle(sec).opacity) < 0.5) return false;
      // the big gap number: plain text on first paint; if it is counting (a CountUp), wait until it reaches the final value
      const big = sec.querySelector("p.display > .num");
      const counting = big?.querySelector(":scope > [aria-hidden]");
      return !counting || counting.textContent === counting.nextElementSibling?.textContent;
    }, null, { timeout: 15000, polling: 16 });
    const ms = Date.now() - t0;
    times.push(ms);
    if (SHOTS && run === 0) {
      await pg.waitForTimeout(Math.max(0, 1500 - ms));
      await pg.screenshot({ path: `${SHOTS}/${tag}-at-1.5s.png` });
      await pg.waitForTimeout(500);
      await pg.screenshot({ path: `${SHOTS}/${tag}-full.png`, fullPage: true });
    }
    if (errs.length) { console.log(tag, "page errors:", errs.join(" | ")); failed++; }
    await ctx.close();
  }
  const worst = Math.max(...times);
  const ok = worst < LIMIT_MS;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${tag}px  answer visible in ${times.map((t) => `${t} ms`).join(", ")}  (limit ${LIMIT_MS} ms)`);
}
await b.close();
process.exit(failed ? 1 : 0);
