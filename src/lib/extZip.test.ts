import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EXT_ZIP_KB } from "@/lib/extWords";

const ZIP = "public/wattch-extension.zip";
const files = (dir: string, pre = ""): string[] =>
  readdirSync(dir).filter((f) => f !== ".DS_Store").flatMap((f) =>
    statSync(join(dir, f)).isDirectory() ? files(join(dir, f), `${pre}${f}/`) : [`${pre}${f}`]);

describe("the downloadable extension zip", () => {
  it("holds exactly the files in extension/, byte for byte (rerun node scripts/ext-zip.mjs if this fails)", () => {
    const listed = execFileSync("unzip", ["-Z1", ZIP], { encoding: "utf8" }).split("\n").filter((l) => l && !l.endsWith("/"));
    const want = files("extension").map((f) => `wattch-extension/${f}`);
    expect(listed.sort()).toEqual(want.sort());
    for (const f of want) {
      const inZip = execFileSync("unzip", ["-p", ZIP, f], { maxBuffer: 1 << 24 });
      expect(Buffer.compare(inZip, readFileSync(join("extension", f.slice("wattch-extension/".length)))), f).toBe(0);
    }
  });
  it("the size shown on /extension matches the real file", () => {
    expect(Math.round(statSync(ZIP).size / 1024)).toBe(EXT_ZIP_KB);
  });
  it("the page shots are the gallery shots", () => {
    for (const f of ["ext-results.png", "ext-trap.png"]) expect(Buffer.compare(readFileSync(`public/extension/${f}`), readFileSync(`docs/gallery/${f}`)), f).toBe(0);
  });
});
