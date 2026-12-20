// Browser check for "Use my real meter data" (server on :3123 by default). Needs test-data/meter/ (npx tsx scripts/make-synthetic-meter.ts).
// Opens the panel, loads SYNTHETIC files, checks the numbers on the wall and a plan page, runs axe, saves screenshots to docs/screenshots/smt/.
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";

const require = createRequire(import.meta.url);
const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const base = process.argv[2] ?? "http://localhost:3123";
const out = "docs/screenshots/smt";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
let bad = 0;
const check = (ok, msg) => { console.log(ok ? "ok  " : "FAIL", msg); if (!ok) bad++; };
const axe = async (page, label) => {
  await page.addScriptTag({ content: axeSrc });
  const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((x) => ({ id: x.id, impact: x.impact, eg: x.nodes[0]?.target?.join(" ") })));
  const s = v.filter((x) => x.impact === "serious" || x.impact === "critical");
  check(s.length === 0, `axe ${label} ${JSON.stringify(v)}`);
};

for (const lang of ["en", "es"]) {
  for (const w of [375, 1440]) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 }, reducedMotion: "reduce" });
    const uploads = [];
    page.on("request", (r) => { if (r.method() !== "GET") uploads.push(r.url()); });
    const suffix = lang === "es" ? "&lang=es" : "";
    await page.goto(`${base}/wall?kwh=1100${suffix}`, { waitUntil: "networkidle" });
    const name = new RegExp(lang === "es" ? "datos reales de mi medidor" : "real meter data", "i");
    await page.getByRole("button", { name }).first().waitFor({ timeout: 20000 });
    await page.getByRole("button", { name }).first().scrollIntoViewIfNeeded();
    await page.getByRole("button", { name }).first().click();
    await page.waitForTimeout(200);
    check(await page.getByText(lang === "es" ? "No se sube ni se guarda nada" : "Nothing is uploaded or stored").isVisible(), `${lang} ${w}: privacy line shown`);
    check((await page.locator("ol li").filter({ hasText: /SmartMeterTexas|Export My Report|Submit Update/ }).count()) === 3, `${lang} ${w}: 3 steps`);
    check((await page.locator('a[href*="smartmetertexas.com"]').count()) >= 2, `${lang} ${w}: links to Smart Meter Texas`);
    await page.screenshot({ path: `${out}/panel-${lang}-${w}.png`, fullPage: false });
    await axe(page, `${lang} ${w} panel open`);

    // a too-short file gives a plain error
    const file = page.locator('input[type=file]');
    await file.setInputFiles("test-data/meter/SYNTHETIC-too-short.csv");
    const alert = page.locator("p[role=alert]");
    await alert.waitFor();
    check(/ 5\b|\b5\./.test(await alert.innerText()), `${lang} ${w}: short file message: ${await alert.innerText()}`);

    // a night-heavy 15-minute file works
    await file.setInputFiles("test-data/meter/SYNTHETIC-night-heavy-15min.csv");
    await page.getByRole("status").filter({ hasText: lang === "es" ? "Usando el archivo real" : "Using your real meter file" }).waitFor({ timeout: 20000 });
    const url = new URL(page.url());
    check(!!url.searchParams.get("t") && !!url.searchParams.get("m"), `${lang} ${w}: link carries m= and t=`);
    check(uploads.length === 0, `${lang} ${w}: no non-GET request (nothing uploaded)`);
    await page.screenshot({ path: `${out}/loaded-${lang}-${w}.png`, fullPage: false });
    await axe(page, `${lang} ${w} loaded`);

    if (w === 1440) {
      // plan page: Chariot Bright Nights 12 (34725): night-heavy home vs label
      await page.goto(`${base}/plan/34725?${url.searchParams.toString()}`, { waitUntil: "networkidle" });
      const note = await page.getByRole("note").filter({ hasText: /\d+%/ }).first().innerText();
      check(/\d+%.*\d+%/s.test(note), `${lang}: plan page note: ${note}`);
      await page.screenshot({ path: `${out}/plan-${lang}-${w}.png`, fullPage: true });
      await axe(page, `${lang} plan page with meter`);
    }
    await page.close();
  }
}
await browser.close();
process.exit(bad ? 1 : 0);
