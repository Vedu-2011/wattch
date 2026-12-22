// Live release check (logged out, fresh browser): home, a result with "Switch for me", the /switch sheet,
// /extension + zip 200, and the smart-meter upload with a SYNTHETIC CSV. Screenshots to OUT.
// Usage: BASE=https://getwattch.vercel.app OUT=<dir> node scripts/live-release.mjs   (needs test-data/meter/: npx tsx scripts/make-synthetic-meter.ts)
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { chromium } from "playwright-core";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// the list date comes from src/lib/listDate.ts, never hard-coded here
const LIST_EN = /en:\s*"([^"]+)"/.exec(readFileSync(join(ROOT, "src/lib/listDate.ts"), "utf8"))?.[1];
if (!LIST_EN) throw new Error("could not read LIST_DATE.en from src/lib/listDate.ts");
const CSV = join(ROOT, "test-data/meter/SYNTHETIC-night-heavy-15min.csv");
if (!existsSync(CSV)) execFileSync("npx", ["tsx", "scripts/make-synthetic-meter.ts"], { cwd: ROOT, stdio: "inherit" });
const BASE = process.env.BASE ?? "https://getwattch.vercel.app";
const OUT = process.env.OUT ?? "docs/screenshots/live";
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
let bad = 0;
const check = (ok, what) => { console.log(ok ? "PASS" : "FAIL", what); if (!ok) bad++; };

for (const w of [1440, 375]) {
  const ctx = await b.newContext({ viewport: { width: w, height: w > 400 ? 900 : 812 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  // 1. home
  const r = await page.goto(BASE + "/", { waitUntil: "networkidle" });
  check(r.status() === 200, `${w} home 200`);
  check(await page.getByRole("link", { name: "Chrome" }).first().isVisible(), `${w} home: Chrome link in the header`);
  await page.screenshot({ path: `${OUT}/01-home-${w}.png` });

  // 2. a result: the wall at 1,100 kWh with the top pick and its Switch for me button
  await page.goto(BASE + "/wall?kwh=1100", { waitUntil: "networkidle" });
  const sw = page.getByRole("button", { name: /Switch for me/ }).or(page.getByRole("link", { name: /Switch for me/ })).first();
  await sw.waitFor({ timeout: 60000 });
  check(true, `${w} wall: Switch for me shown on the top result`);
  check(await page.getByText(new RegExp(LIST_EN)).first().isVisible(), `${w} wall: dated line shown (${LIST_EN})`);
  await sw.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/02-result-${w}.png` });

  // 3. the Switch for me sheet (opened directly so no provider tab opens from the check)
  const rs = await page.goto(BASE + "/switch/37797?kwh=1100", { waitUntil: "networkidle" });
  check(rs.status() === 200, `${w} /switch/37797 200`);
  await page.screenshot({ path: `${OUT}/03-switch-${w}.png` });

  // 4. /extension + the zip
  const re = await page.goto(BASE + "/extension", { waitUntil: "networkidle" });
  check(re.status() === 200, `${w} /extension 200`);
  const zip = await page.request.get(BASE + "/wattch-extension.zip");
  check(zip.status() === 200 && (await zip.body()).length > 10000, `${w} zip 200 (${(await zip.body()).length} bytes)`);
  await page.screenshot({ path: `${OUT}/04-extension-${w}.png` });

  // 5. smart-meter upload (SYNTHETIC file; read in the browser only)
  const uploads = [];
  page.on("request", (q) => { if (q.method() !== "GET") uploads.push(q.url()); });
  await page.goto(BASE + "/wall?kwh=1100", { waitUntil: "networkidle" });
  const open = page.getByRole("button", { name: /real meter data/i }).first();
  await open.waitFor({ timeout: 60000 });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  await page.locator("input[type=file]").setInputFiles(CSV);
  const st = page.getByRole("status").filter({ hasText: "Using your real meter file" });
  await st.waitFor({ timeout: 20000 });
  await st.scrollIntoViewIfNeeded();
  const u = new URL(page.url());
  check(!!u.searchParams.get("m") && !!u.searchParams.get("t"), `${w} meter: link carries m= and t=`);
  check(uploads.length === 0, `${w} meter: nothing uploaded (no non-GET request)`);
  await page.screenshot({ path: `${OUT}/05-meter-${w}.png` });

  check(errors.length === 0, `${w} no page errors ${errors.join(" | ")}`);
  await ctx.close();
}
await b.close();
console.log(bad ? `${bad} FAILED` : "ALL PASS");
process.exit(bad ? 1 : 0);
