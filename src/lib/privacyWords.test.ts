import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WINDOWS } from "./meter/windows";
import { PRIVACY_WORDS, STORAGE_KEYS } from "./privacyWords";

/** Every source file that ships, without the tests. */
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [];
});
const src = files("src").filter((f) => !f.endsWith("privacyWords.ts")).map((f) => ({ f, text: readFileSync(f, "utf8") }));
const using = (re: RegExp) => src.filter((s) => re.test(s.text)).map((s) => s.f);

describe("/privacy says what the code does (change both together)", () => {
  it("English and Spanish have the same sections with the same number of points", () => {
    const shape = (l: "en" | "es") => PRIVACY_WORDS[l].sections.map((s) => [s.id, s.points.length]);
    expect(shape("es")).toEqual(shape("en"));
    expect(PRIVACY_WORDS.es.ask.length).toBe(PRIVACY_WORDS.en.ask.length);
  });
  it("browser storage is used in one place, under the names the page gives", () => {
    expect(using(/sessionStorage|localStorage|indexedDB/)).toEqual(["src/components/Wall.tsx"]);
    const key = readFileSync("src/components/Wall.tsx", "utf8").match(/const SEEN_KEY = "([^"]+)"/)?.[1];
    expect(STORAGE_KEYS).toEqual([`${key}-houston`, `${key}-dallas`]);
    for (const name of STORAGE_KEYS) for (const l of ["en", "es"] as const) {
      expect(PRIVACY_WORDS[l].sections.find((s) => s.id === "device")!.points.join(" ")).toContain(name);
    }
  });
  it("says how many numbers from a meter file go into the link", () => {
    expect(WINDOWS.length).toBe(4); // "four parts of the day and week"
    for (const l of ["en", "es"] as const) expect(PRIVACY_WORDS[l].sections.find((s) => s.id === "meter")!.points.join(" ")).toContain(`${WINDOWS.length * 12} p`);
  });
  it("no cookies, no log lines, no visitor tracking", () => {
    expect(using(/document\.cookie|next\/headers|set-cookie|sendBeacon|console\.(log|info|warn|error)/i)).toEqual([]);
    const { dependencies } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(Object.keys(dependencies).filter((d) => /analytics|insights|sentry|posthog|redis|postgres|prisma/i.test(d))).toEqual([]);
  });
  it("the browser only ever asks this site; the AI and Anakin are used by scripts, not by pages", () => {
    expect(using(/\bfetch\(/)).toEqual(["src/components/LiveCheck.tsx", "src/lib/reader/fetchEfl.ts", "src/lib/reader/parse.ts"]);
    const app = src.filter((s) => /^src\/(app|components)\//.test(s.f)).map((s) => s.text).join("\n");
    expect(app).not.toMatch(/reader\/parse"|anakinRead|\bfetchEfl\b(?!")/);
  });
  it("the extension saves only the kWh and makes no requests", () => {
    const js = ["content.js", "popup.js", "bill.js"].map((f) => readFileSync(join("extension", f), "utf8")).join("\n");
    expect(js.match(/storage\.local\.set\([^)]*?\}/g)).toEqual(["storage.local.set({ kwh: n }"]);
    expect(js).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(JSON.parse(readFileSync("extension/manifest.json", "utf8")).permissions).toEqual(["storage"]);
  });
  it("the footer links to the page in both languages", () => {
    expect(existsSync("src/app/privacy/page.tsx")).toBe(true);
    const chrome = readFileSync("src/components/SiteChrome.tsx", "utf8");
    expect(chrome).toContain('"/privacy?lang=es" : "/privacy"');
  });
  it("makes no promise the site can't keep", () => {
    expect(JSON.stringify(PRIVACY_WORDS)).not.toMatch(/unhackable|100% (secure|segur)|bank-grade|GDPR|COPPA|HIPAA|lawyer|abogad/i);
  });
});
