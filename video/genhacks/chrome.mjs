/** Playwright's own Chromium only, newest installed build. Never the real Google Chrome app. */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CACHE = join(homedir(), "Library/Caches/ms-playwright");

function newest(prefix, tails) {
  const dirs = readdirSync(CACHE).filter((d) => new RegExp(`^${prefix}-\\d+$`).test(d)).sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const d of dirs) for (const t of tails) if (existsSync(join(CACHE, d, t))) return join(CACHE, d, t);
  throw new Error(`${prefix} not found: npx playwright install chromium`);
}

export const headlessShell = () => newest("chromium_headless_shell", ["arm64", "x64"].map((a) => `chrome-headless-shell-mac-${a}/chrome-headless-shell`));
/** the full browser: the headless shell can't load extensions */
export const chromeForTesting = () => newest("chromium", ["chrome-mac-arm64", "chrome-mac", "chrome-mac-x64"].map((a) => `${a}/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`));
