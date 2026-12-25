/**
 * Records a page with Chrome's own screencast and the REAL time of every frame, then writes a steady 30 fps clip that starts at t0.
 * Playwright's recordVideo writes at least one 25 fps frame per repaint, so every scroll or cursor glide came out stretched
 * and the picture fell up to 2.8 s behind the voice.
 */
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

/** Start filming `pg`. Returns stop(file), which ends the recording and writes `file` (H.264, near lossless). */
export async function film(pg, t0, dir, { width, height }) {
  mkdirSync(dir, { recursive: true });
  const cdp = await pg.context().newCDPSession(pg);
  const frames = [], writes = [];
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = join(dir, `f${String(frames.length).padStart(6, "0")}.jpg`);
    frames.push({ file, at: metadata.timestamp * 1000 - t0 });
    writes.push(writeFile(file, Buffer.from(data, "base64")));
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
  return async (file) => {
    const end = Date.now() - t0;
    await cdp.send("Page.stopScreencast").catch(() => {});
    await Promise.all(writes);
    if (!frames.length) throw new Error("no frames filmed");
    // each picture stays up until the next one; the first also covers the wait since t0
    const lines = ["ffconcat version 1.0"];
    frames.forEach((f, i) => {
      const from = i ? f.at : 0, to = i + 1 < frames.length ? frames[i + 1].at : Math.max(end, f.at + 40);
      lines.push(`file '${f.file}'`, `duration ${(Math.max(1, to - from) / 1000).toFixed(4)}`);
    });
    lines.push(`file '${frames.at(-1).file}'`);
    const list = join(dir, "frames.ffconcat");
    writeFileSync(list, lines.join("\n"));
    await promisify(execFile)("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list,
      "-vf", `fps=30,scale=${width}:${height}:out_range=tv,format=yuv420p`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-t", (end / 1000).toFixed(3), file]);
    return frames.length;
  };
}
