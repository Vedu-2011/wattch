/**
 * Loads extension/ unpacked in Chrome for Testing and checks it on a saved copy of a real Power to Choose results
 * page (test-data/ptc/results-77002.html, ZIP 77002, all 143 plans, read Dec 22 2026). Nothing goes to the internet:
 * powertochoose.org is served from test-data/ptc/site, everything else gets an empty reply.
 * Usage: node scripts/ext-check.mjs  (SHOTS=1 also saves docs/gallery/ext-popup.png)
 */
import { chromium } from "playwright-core";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const EXT = join(ROOT, "extension");
const FIX = join(ROOT, "test-data/ptc");
const PAGE = "https://www.powertochoose.org/en-us/Plan/Results";

function chromeForTesting() {
  if (process.env.CHROME_FOR_TESTING) return process.env.CHROME_FOR_TESTING;
  const cache = join(process.env.HOME, "Library/Caches/ms-playwright");
  const dirs = readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const d of dirs) {
    for (const arch of ["chrome-mac-arm64", "chrome-mac", "chrome-mac-x64"]) {
      const p = join(cache, d, arch, "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
      if (existsSync(p)) return p;
    }
  }
  throw new Error("Chrome for Testing not found (branded Chrome can't load unpacked extensions from the command line). Run: npx playwright install chromium");
}

/** Chrome's ID for an unpacked extension: sha256 of its folder path, first 32 hex digits mapped 0-f → a-p. */
const extId = (path) => [...createHash("sha256").update(path).digest("hex").slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join("");

// The same data + math the extension runs, to know what each box must say.
const sandbox = {};
new Function("globalThis", readFileSync(join(EXT, "plans.js"), "utf8") + readFileSync(join(EXT, "bill.js"), "utf8"))(sandbox);
const { WattchData: DATA, WattchBill: BILL } = sandbox;
const html = readFileSync(join(FIX, "results-77002.html"), "utf8");
const rowIds = [...html.matchAll(/class="chkcompare" id="plan_(\d+)"/g)].map((m) => m[1]);
// each row's printed 500 / 1,000 / 2,000 kWh averages, read straight from the saved HTML
const printed = Object.fromEntries(html.split('<tr class="row').slice(1).map((r) => {
  const id = /id="plan_(\d+)"/.exec(r)?.[1];
  const k1000 = Number(/class="price">([\d.]+)/.exec(r)?.[1]);
  const k500 = Number(/500 kWh <span>([\d.]+)/.exec(r)?.[1]);
  const k2000 = Number(/2000 kWh <span>([\d.]+)/.exec(r)?.[1]);
  return [id, { k500, k1000, k2000 }];
}));
const isSame = (p, id) => ["k500", "k1000", "k2000"].every((k) => Math.abs(printed[id][k] - p.read[k]) <= 0.051);

const TYPES = { ".css": "text/css", ".png": "image/png", ".gif": "image/gif", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const fails = [];
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) fails.push(msg); };

const want = (kwh) => Object.fromEntries(rowIds.map((id) => {
  const p = DATA.plans[id];
  const current = !!p?.pricing && isSame(p, id);
  return [id, { known: !!p, changed: !!p?.pricing && !current, monthly: current ? BILL.trueMonthly(p.pricing, kwh, DATA.shapes[p.area]).monthly : null, trap: !!p?.traps.length }];
}));

async function readBoxes(page) {
  return page.$$eval("input.chkcompare", (inputs) => inputs.map((i) => {
    const tr = i.closest("tr");
    const box = tr.querySelector(".wattch-box");
    return {
      id: i.value, has: !!box, monthly: box?.getAttribute("data-wattch-monthly") ?? null, trap: !!box?.querySelector(".wattch-trap"), cond: !!box?.querySelector(".wattch-cond"),
      text: box?.textContent ?? "", best: tr.classList.contains("wattch-best-row"),
    };
  }));
}

function compare(boxes, kwh) {
  const w = want(kwh);
  check(boxes.length === rowIds.length && boxes.length > 100, `${kwh} kWh: page has all ${rowIds.length} plan rows`);
  check(boxes.every((b) => b.has), `${kwh} kWh: every row got a Wattch box`);
  const costBad = boxes.filter((b) => String(w[b.id].monthly ?? "null") !== String(b.monthly ?? "null"));
  check(costBad.length === 0, `${kwh} kWh: true monthly cost matches the site's math on all ${boxes.filter((b) => b.monthly).length} priced rows${costBad.length ? ` (bad: ${costBad.slice(0, 3).map((b) => b.id).join(",")})` : ""}`);
  const trapBad = boxes.filter((b) => b.trap !== w[b.id].trap);
  const trapIds = boxes.filter((b) => b.trap).map((b) => b.id);
  check(trapBad.length === 0 && trapIds.length > 0, `${kwh} kWh: usage-trap badge on exactly the right ${trapIds.length} plans (${trapIds.join(", ")})`);
  const changed = boxes.filter((b) => w[b.id].changed);
  // Zero changed is a real answer right after a fresh read (Dec 22: the page and the read agree). Any plan that did change must say so.
  check(changed.every((b) => b.text.includes("New price since " + DATA.readOn) && !b.monthly), `${kwh} kWh: the ${changed.length} plans whose price changed since the read say so and show no old cost`);
  if (kwh === 1100) console.log(`DRIFT listed=${boxes.length} changed=${changed.length} same=${boxes.filter((b) => b.monthly).length} unread=${boxes.filter((b) => !w[b.id].known).length}`);
  const unknown = boxes.filter((b) => !w[b.id].known);
  check(unknown.every((b) => b.text.includes("Not read by Wattch yet")), `${kwh} kWh: the ${unknown.length} plans Wattch hasn't read say so, no made-up price`);
  const priced = boxes.filter((b) => b.monthly);
  const needsCond = (b) => !!b.monthly && DATA.plans[b.id].pricing.credits.some((c) => c.conditional);
  const condBad = boxes.filter((b) => b.cond !== needsCond(b));
  check(condBad.length === 0, `${kwh} kWh: autopay/add-on credit note on exactly the ${boxes.filter(needsCond).length} priced plans that count one${condBad.length ? ` (bad: ${condBad.slice(0, 3).map((b) => b.id).join(",")})` : ""}`);
  const min = Math.min(...priced.map((b) => Number(b.monthly)));
  const best = boxes.filter((b) => b.best);
  check(best.length === 1 && Number(best[0].monthly) === min, `${kwh} kWh: one row marked lowest true cost ($${min}/mo, plan ${best[0]?.id})`);
  return { min, best: best[0]?.id };
}

const browser = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "wattch-ext-")), {
  executablePath: chromeForTesting(),
  headless: true,
  viewport: { width: 1440, height: 900 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
const outside = [];
await browser.route("**/*", async (route) => {
  const u = new URL(route.request().url());
  if (u.protocol === "chrome-extension:") return route.continue();
  if (u.hostname === "www.powertochoose.org") {
    if (u.pathname === "/en-us/Plan/Results") return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html });
    const f = join(FIX, "site", decodeURIComponent(u.pathname));
    if (f.startsWith(join(FIX, "site") + "/") && existsSync(f)) return route.fulfill({ status: 200, contentType: TYPES[extname(f).toLowerCase()] ?? "application/octet-stream", body: readFileSync(f) });
    return route.fulfill({ status: 404, body: "" });
  }
  outside.push(u.hostname);
  return route.fulfill({ status: 204, body: "" });
});

const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(PAGE);
await page.waitForSelector(".wattch-box", { timeout: 15000 });
const at1100 = compare(await readBoxes(page), DATA.defaultKwh);

// The popup: change usage to 2,000 kWh and watch the page re-price itself.
const popup = await browser.newPage();
await popup.setViewportSize({ width: 320, height: 420 });
popup.on("pageerror", (e) => errors.push(`popup: ${e.message}`));
await popup.goto(`chrome-extension://${extId(EXT)}/popup.html`);
await popup.waitForFunction(() => document.querySelector("#kwh").value !== "");
check((await popup.inputValue("#kwh")) === String(DATA.defaultKwh), `popup starts at ${DATA.defaultKwh} kWh`);
await popup.fill("#kwh", "50");
await popup.click("button[type=submit]");
check(((await popup.textContent("#status")) ?? "").includes("100 to 5,000"), "popup refuses 50 kWh with a plain message");
await popup.fill("#kwh", "2000");
await popup.click("button[type=submit]");
await popup.waitForFunction(() => document.querySelector("#status").textContent.includes("Saved"));
check((await popup.textContent("#status")).includes("2,000 kWh"), "popup saves 2,000 kWh");
await page.bringToFront();
await page.waitForFunction(() => document.querySelector(".wattch-box[data-wattch-monthly]")?.textContent.includes("2,000 kWh"), null, { timeout: 5000 });
const at2000 = compare(await readBoxes(page), 2000);
check(at1100.min !== at2000.min, `costs changed with usage ($${at1100.min} → $${at2000.min} lowest)`);
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(" | ")}` : ""}`);
check(!outside.some((h) => /getwattch|vercel/.test(h)), "the extension sent nothing to Wattch's site");

if (process.env.SHOTS) {
  await popup.fill("#kwh", "1100");
  await popup.click("button[type=submit]");
  await page.bringToFront();
  await page.waitForFunction(() => document.querySelector(".wattch-box[data-wattch-monthly]")?.textContent.includes("1,100 kWh"));
  await popup.reload();
  await popup.waitForFunction(() => document.querySelector("#kwh").value !== "");
  await popup.screenshot({ path: join(ROOT, "docs/gallery/ext-popup.png") });
  console.log("saved docs/gallery/ext-popup.png (the page shots come from the live site: scripts/ext-live.mjs)");
}

await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED` : "\nALL PASS");
process.exit(fails.length ? 1 : 0);
