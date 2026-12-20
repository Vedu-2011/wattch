/**
 * Packs extension/ into public/wattch-extension.zip (one folder, "wattch-extension") for the /extension page, and
 * copies the two gallery shots into public/extension/. Run after changing the extension:  node scripts/ext-zip.mjs
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const OUT = join(ROOT, "public/wattch-extension.zip");
const stage = mkdtempSync(join(tmpdir(), "wattch-zip-"));
symlinkSync(join(ROOT, "extension"), join(stage, "wattch-extension"));
const tmpZip = join(stage, "out.zip");
execFileSync("zip", ["-q", "-r", "-X", tmpZip, "wattch-extension", "-x", "*.DS_Store"], { cwd: stage });
// the old zip is replaced, never deleted first, so a failed run leaves the last good one in place
renameSync(tmpZip, OUT);
mkdirSync(join(ROOT, "public/extension"), { recursive: true });
for (const f of ["ext-results.png", "ext-trap.png", "ext-popup.png"]) {
  const src = join(ROOT, "docs/gallery", f);
  if (existsSync(src)) copyFileSync(src, join(ROOT, "public/extension", f));
}
console.log("wrote public/wattch-extension.zip + public/extension/*.png");
