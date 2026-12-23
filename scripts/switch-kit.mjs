/**
 * "Switch for me", end to end in a real browser (EN + ES, 375 + 1440):
 * result page, and a plan's own page → one click → the provider's sign-up page opens in a new tab (a real https URL from the data),
 * the plan name + ID land on the clipboard, a valid .ics downloads, and the printable /switch checklist shows.
 * Outside sites are blocked, so nothing is ever sent to a provider.
 *   npm run build && npx next start -p 3122   then   BASE=http://localhost:3122 node scripts/switch-kit.mjs
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { chromePath } from "./browser.mjs";

const BASE = process.env.BASE ?? "http://localhost:3000";
const enrollFromData = new Set(["data/plans.json", "data/plans-dallas.json"].flatMap((f) => JSON.parse(readFileSync(f, "utf8")).plans.map((p) => p.meta.enrollUrl.replace(/^http:\/\//i, "https://"))));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) failed++; };

/** RFC 5545 basics: CRLF, ≤75-octet lines, balanced blocks, one VEVENT with an all-day DTSTART. */
function icsProblems(ics) {
  const out = [];
  if (!ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")) out.push("header");
  if (!ics.endsWith("END:VCALENDAR\r\n")) out.push("footer");
  if (/[^\r]\n/.test(ics)) out.push("bare LF");
  for (const l of ics.split("\r\n")) if (new TextEncoder().encode(l).length > 75) out.push(`long line: ${l.slice(0, 30)}`);
  for (const k of ["VCALENDAR", "VEVENT", "VALARM"]) if (ics.split(`BEGIN:${k}`).length !== ics.split(`END:${k}`).length) out.push(`unbalanced ${k}`);
  if ((ics.match(/BEGIN:VEVENT/g) ?? []).length !== 1) out.push("not exactly one event");
  if (!/DTSTART;VALUE=DATE:\d{8}\r\n/.test(ics)) out.push("DTSTART");
  for (const k of ["UID:", "DTSTAMP:", "SUMMARY:"]) if (!ics.includes(`\r\n${k}`)) out.push(k);
  return out;
}

const b = await chromium.launch({ executablePath: chromePath() });
// a ranked plan's page gets the same button; plan pages Wattch doesn't rank (month to month, prepaid, not verified) don't
const PLAN = process.env.PLAN ?? "37797";
const RUNS = [["wall", "en", 1440], ["wall", "en", 375], ["wall", "es", 375], ["plan", "en", 1440], ["plan", "en", 375], ["plan", "es", 375]];
for (const [from, lang, width] of RUNS) {
  const tag = `${from} ${lang}@${width}`;
  const ctx = await b.newContext({ viewport: { width, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  // never reach a real provider: any outside page is answered with a local stub (so the tab still shows its URL)
  await ctx.route((u) => !u.href.startsWith(BASE), (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>stub: outside site not loaded in tests</p>" }));
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  await pg.goto(`${BASE}/${from === "plan" ? `plan/${PLAN}` : "wall"}?kwh=1100${lang === "es" ? "&lang=es" : ""}&replay=0`, { waitUntil: "networkidle" });
  const btn = pg.getByRole("button", { name: lang === "es" ? "Cámbiame de plan" : "Switch for me" });
  await btn.waitFor({ timeout: 30000 });
  const expected = await btn.getAttribute("data-signup");
  const [popup, download] = await Promise.all([ctx.waitForEvent("page"), pg.waitForEvent("download"), btn.click()]);
  await popup.waitForURL(/^https:/, { timeout: 5000 }).catch(() => {});
  const opened = popup.url();
  check(/^https:\/\//.test(expected ?? "") && enrollFromData.has(expected), `${tag} sign-up link is an https URL from the data (${expected})`);
  check(opened === expected, `${tag} new tab opened the sign-up page (${opened})`);
  const ics = readFileSync(await download.path(), "utf8");
  const probs = icsProblems(ics);
  check(probs.length === 0, `${tag} .ics is valid${probs.length ? `: ${probs.join(", ")}` : ""} (${download.suggestedFilename()})`);
  const unfolded = ics.replace(/\r\n /g, "");
  check(/Early-cancel fee:|Cargo por cancelar:/.test(unfolded) && /Shop again|Vuelve a comparar/.test(unfolded), `${tag} .ics says shop again + lists the fee and traps`);
  const start = /DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/.exec(ics);
  const days = start ? (Date.UTC(+start[1], +start[2] - 1, +start[3]) - Date.now()) / 86400000 : -1;
  check(days > 0, `${tag} reminder date is in the future (${start?.slice(1).join("-")}, in ${Math.round(days)} days)`);
  await pg.waitForURL(/\/switch\/[^/?]+\?.*kit=1/, { timeout: 10000 });
  await pg.waitForLoadState("networkidle");
  const clip = await pg.evaluate(() => navigator.clipboard.readText());
  check(/Power to Choose/.test(clip), `${tag} clipboard has the plan name + ID ("${clip}")`);
  const body = await pg.innerText("main");
  check(/Here's what I just did|Esto es lo que acabo de hacer/.test(body), `${tag} sheet says what was done`);
  check(/Leaving early costs|No early-cancel fee|Cancelar antes cuesta|Sin cargo por cancelar/.test(body), `${tag} sheet shows the early-cancel fee`);
  const efl = await pg.locator("main a[href^='http']").filter({ hasNotText: /sign-up|registro/ }).last().getAttribute("href");
  check(/^https?:\/\//.test(efl ?? ""), `${tag} sheet links the plan's label (${efl?.slice(0, 60)}…)`);
  check(errs.length === 0, `${tag} no page errors${errs.length ? `: ${errs.join(" | ")}` : ""}`);
  if (from === "plan") check(new URL(pg.url()).pathname === `/switch/${PLAN}` && new URL(pg.url()).searchParams.get("kwh") === "1100", `${tag} went to this plan's own sheet, same usage (${pg.url().replace(BASE, "")})`);
  if (from === "wall" && width === 1440) await pg.screenshot({ path: "docs/gallery/switch-sheet.png", fullPage: true });
  await ctx.close();
}
{
  const pg = await b.newPage();
  for (const [q, button] of [["", "Switch for me"], ["?lang=es", "Cámbiame de plan"]]) {
    await pg.goto(`${BASE}/plan/619${q}`, { waitUntil: "networkidle" });
    check((await pg.locator("h1").count()) === 1 && (await pg.getByRole("button", { name: button }).count()) === 0, `/plan/619${q} (variable, not ranked) has no switch button`);
    for (const path of ["plan", "switch"]) {
      await pg.goto(`${BASE}/${path}/619${q}`, { waitUntil: "networkidle" });
      const body = await pg.innerText("main");
      check(/month to month|mes a mes/.test(body) && !/\b0[- ](month|mes)/i.test(body), `/${path}/619${q} says month to month, never 0 months`);
    }
  }
}
await b.close();
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
