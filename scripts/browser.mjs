/**
 * Which browser the scripts drive: always Playwright's own headless Chromium, never the Chrome app in /Applications.
 *   1. CHROME_PATH, if it's set
 *   2. the build this playwright-core version asks for (undefined = let Playwright find it)
 *   3. the newest headless build already in Playwright's cache (another project may have installed a newer one)
 * With none of them, Playwright stops with its own "npx playwright install chromium" message.
 */
import { existsSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { chromium } from "playwright-core";

const PREFIX = "chromium_headless_shell-";
const EXE = ["chrome-headless-shell", "headless_shell", "chrome-headless-shell.exe", "headless_shell.exe"];

/** The program inside one cached build folder, or undefined when the download is missing or unfinished. */
function exeIn(build) {
  for (const d of readdirSync(build, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const exe = EXE.map((e) => join(build, d.name, e)).find((p) => existsSync(p));
    if (exe) return exe;
  }
}

export function chromePath(env = process.env, wanted = chromium.executablePath()) {
  if (env.CHROME_PATH) return env.CHROME_PATH;
  // wanted looks like <cache>/chromium-1194/chrome-mac/…: walk up to the build folder to learn the cache and the number
  let dir = wanted;
  while (dir && dirname(dir) !== dir && !/^chromium-\d+$/.test(basename(dir))) dir = dirname(dir);
  const cache = dirname(dir);
  if (!/^chromium-\d+$/.test(basename(dir)) || !existsSync(cache)) return undefined;
  const rev = (name) => Number(name.slice(PREFIX.length));
  const builds = readdirSync(cache).filter((n) => /^chromium_headless_shell-\d+$/.test(n)).sort((a, b) => rev(b) - rev(a));
  const own = PREFIX + basename(dir).split("-")[1];
  if (builds.includes(own) && exeIn(join(cache, own))) return undefined;
  for (const n of builds) {
    const exe = exeIn(join(cache, n));
    if (exe) return exe;
  }
  return undefined;
}
