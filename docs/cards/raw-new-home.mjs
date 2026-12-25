// The new home page (hero + "Check my plan" box) for the gallery: docs/gallery/1-home.png (1920x1080), raw/check-box.png (card 7),
// raw/phone-result.png (card 2). Needs a production build running:  BASE=http://localhost:3000 node docs/cards/raw-new-home.mjs
// Gallery cards 2 + 7, from the live site:  BASE=https://getwattch.vercel.app ONLY=box,phone node docs/cards/raw-new-home.mjs
// Before a picture is saved, its numbers are compared with scripts/first-screen-data.ts (the site's own code) and data/plans.json: the headline gap,
// the checked/listed count, the 3D label's three prices and credit, the picked plan, and the phone answer (price, sticker, gap, 12-month note, exit fee).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromePath } from "../../scripts/browser.mjs";
const BASE = process.env.BASE ?? "http://localhost:3000";
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const want = JSON.parse(execFileSync("npx", ["tsx", "scripts/first-screen-data.ts"], { cwd: at("../../"), encoding: "utf8" }).trim().split("\n").pop()).houston;
const plans = JSON.parse(readFileSync(at("../../data/plans.json"), "utf8")).plans;
const checked = `${plans.filter((p) => p.check.status === "verified").length} of ${plans.length} checked`;
const gap = `$${want.gap.toLocaleString("en-US")}`;
const flat = (s) => s.replace(/\s+/g, " ");
const must = (text, part, where) => { if (!flat(text).includes(part)) throw new Error(`${where}: "${part}" is not on screen: ${text.slice(0, 200)}`); };
const b = await chromium.launch({ executablePath: chromePath() });

/** Opens the home page and waits until the headline shows the final number. */
async function open(opts) {
  const pg = await (await b.newContext(opts)).newPage();
  await pg.goto(BASE + "/", { waitUntil: "networkidle" });
  await pg.locator("#home-title", { hasText: gap }).waitFor({ timeout: 15000 });
  return pg;
}
/** Picks the plan with the lowest advertised price, at the default 1,100 kWh. */
async function pickPlan(pg) {
  const box = pg.locator("#check");
  await box.locator("input").first().pressSequentially(want.planName, { delay: 15 });
  await box.locator(".hx-list button", { hasText: want.planName }).first().click();
  must(await box.locator(".hx-plan").innerText(), want.planName, "picked plan");
  if (!(await box.getByRole("radio", { name: /1,100/ }).isChecked())) throw new Error("1,100 kWh is not picked");
  return box;
}
const hero = async () => {
  const pg = await open({ viewport: { width: 1920, height: 1080 } });
  // the 3D label shows its back once by itself, then turns to the front and rests
  await pg.locator(".hx-card.is-3d").waitFor({ timeout: 30000 });
  await pg.locator(".hx-card-flip.is-flipped").waitFor({ state: "attached", timeout: 10000 });
  await pg.locator(".hx-card-flip:not(.is-flipped)").waitFor({ state: "attached", timeout: 10000 });
  await pg.waitForTimeout(2500);
  must(await pg.locator("#home-title").innerText(), gap, "headline");
  must(await pg.locator("body").innerText(), checked, "header count");
  const name = (await pg.locator(".hx-face-plan").first().textContent()).trim();
  const label = plans.find((p) => p.meta.planName === name);
  if (!label) throw new Error(`the label's plan "${name}" is not in the data`);
  const face = await pg.locator(".hx-face-front").textContent();
  for (const r of label.check.rows) must(face, `${r.printed.toFixed(1)}¢`, `${name} label at ${r.kwh} kWh`);
  must(face, `$${label.pricing.credits[0].dollars}`, `${name} credit`);
  await pg.screenshot({ path: at("../gallery/1-home.png") });
  console.log("hero:", flat(await pg.locator("[data-hero]").innerText()));
};
const checkBox = async () => {
  const pg = await open({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const box = await pickPlan(pg);
  await pg.mouse.move(5, 5);
  await pg.waitForTimeout(3000);
  await box.screenshot({ path: at("raw/check-box.png") });
  console.log("box:", JSON.stringify(await box.boundingBox()), flat(await box.innerText()));
};
const phone = async () => {
  const pg = await open({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const box = await pickPlan(pg);
  await box.getByRole("button", { name: /Check my plan/ }).tap();
  const res = box.locator("[data-result]");
  await res.waitFor();
  const text = await res.innerText();
  const fee = plans.find((p) => p.meta.id === want.id).pricing.earlyTerminationFee.dollars;
  const months = Math.ceil(fee / (want.gap / 12));
  for (const p of [`${want.cents}¢`, `${want.sticker}¢`, gap, want.note.en, `leaving costs $${fee}, and the savings pay it back in ${months} months`]) must(text, p, "phone result");
  await pg.waitForTimeout(2500);
  await res.evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 14, behavior: "instant" }));
  await pg.waitForTimeout(800);
  await pg.screenshot({ path: at("raw/phone-result.png") });
  console.log("phone:", JSON.stringify(await res.boundingBox()), flat(text));
};
const only = process.env.ONLY?.split(","); // ONLY=box,phone leaves docs/gallery/1-home.png alone
await Promise.all(Object.entries({ hero, box: checkBox, phone }).filter(([n]) => !only || only.includes(n)).map(([, f]) => f())).finally(() => b.close());
