"""GenHacks cut: one ffmpeg pass from clips + cards + captions + his voice -> video/out/wattch-genhacks.mp4 (H.264 + AAC, 1080p30).

Inputs (all made by the other scripts in this folder):
  video/work/clips/<clip>.mp4 + markers.json   record.mjs
  video/work/overlays/*.png                     overlays.mjs
  video/work/voice/voice.wav                    voice-cut.py + voice-splice.py (his own recording, already at the final loudness)
Run from the repo root: python3 video/genhacks/compose.py      (prints the timeline it used)
"""
import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "video/work"
# another version of the cut: NARR=<timing file> VOICE=<wav> OVERLAYS=<folder> OUT=<mp4>
OUT = Path(os.environ.get("OUT", ROOT / "video/out/wattch-genhacks.mp4")).resolve()
NARR = json.loads(Path(os.environ.get("NARR", ROOT / "video/genhacks/narration.json")).read_text())
VOICE = Path(os.environ.get("VOICE", WORK / "voice/voice.wav")).resolve()
OVER = Path(os.environ.get("OVERLAYS", WORK / "overlays")).resolve()
MARK = json.loads((WORK / "clips/markers.json").read_text())
FPS = 30
MAX_SECONDS = 135  # this cut must stay under 2:15

inputs: list[str] = []


def add_input(*args: str) -> int:
    inputs.extend(args)
    return sum(1 for a in inputs if a == "-i") - 1


def camera(keys: list) -> str:
    """Slow zoom: keys are [scene second, left, top, width] of the part of the 1920x1080 picture to show. Eases between keys, holds after the last."""
    def path(k: int) -> str:
        out = str(keys[-1][k])
        for a, b in reversed(list(zip(keys, keys[1:]))):
            f0, f1 = round(a[0] * FPS), round(b[0] * FPS)
            p = f"((on-{f0})/{f1 - f0})"
            step = str(a[k]) if a[k] == b[k] else f"({a[k]}+({b[k] - a[k]})*{p}*{p}*(3-2*{p}))"
            out = f"if(lt(on,{f1}),{step},{out})"
        return f"if(lt(on,{round(keys[0][0] * FPS)}),{keys[0][k]},{out})"
    x, y, w = path(1), path(2), path(3)
    x1, y1 = f"{x}+{w}", f"{y}+{w}*9/16"
    corners = ":".join(f"{n}='{v}'" for n, v in (("x0", x), ("y0", y), ("x1", x1), ("y1", y), ("x2", x), ("y2", y1), ("x3", x1), ("y3", y1)))
    return f"format=yuv444p,perspective={corners}:interpolation=cubic:sense=source:eval=frame,"


def build() -> tuple[list[str], float, list[str]]:
    parts, captions, timeline = [], [], []
    scenes = NARR["scenes"]
    total = scenes[-1]["start"] + scenes[-1]["length"]
    sample = None
    for n, s in enumerate(scenes):
        sid, clip, t = s["id"], s["clip"], s["start"]
        # cut on whole frames so the picture never drifts from the voice
        f0, f1 = round(t * FPS), round((t + s["length"]) * FPS)
        frames = f1 - f0
        if clip.startswith("card"):
            i = add_input("-loop", "1", "-framerate", str(FPS), "-i", str(OVER / f"{clip}.png"))
            fade = "fade=in:st=0:d=0.35" if n == 0 else "fade=in:st=0:d=0.25"
            if n == len(scenes) - 1:
                fade += f",fade=out:st={frames / FPS - 0.6:.3f}:d=0.6"
            parts.append(f"[{i}:v]scale=1920:1080,format=yuv420p,setsar=1,{fade},trim=end_frame={frames},setpts=PTS-STARTPTS[v{n}]")
        else:
            i = add_input("-i", str(WORK / f"clips/{clip}.mp4"))
            # "hold": keep one frame on screen for longer while an added line plays (the clip was filmed without that line)
            hold = ""
            if h := s.get("hold"):
                hold = f"loop=loop={round(h['length'] * FPS)}:size=1:start={round(h['at'] * FPS)},setpts=N/{FPS}/TB,"
                if h.get("mark"):
                    captions.append((OVER / f"mark-{sid}.png", t + h["at"] + h.get("markAfter", 0.2), t + h.get("markUntil", h["at"] + h["length"])))
            parts.append(f"[{i}:v]trim=start={MARK[clip][sid]:.3f},setpts=PTS-STARTPTS,fps={FPS},{hold}tpad=stop_mode=clone:stop_duration=1,"
                         f"trim=end_frame={frames},setpts=PTS-STARTPTS,scale=1920:1080,{camera(s['zoom']) if 'zoom' in s else ''}format=yuv420p,setsar=1[v{n}]")
        for k, line in enumerate(s["lines"]):
            a = t + line["at"]
            if not clip.startswith("card"):
                nxt = s["lines"][k + 1]["at"] - 0.05 if k + 1 < len(s["lines"]) else s["length"]
                captions.append((OVER / f"cap-{sid}-{k}.png", a - 0.05, t + min(line["end"] + 0.4, nxt)))
            if note := line.get("note"):  # only while he says the line
                captions.append((OVER / f"note-{sid}-{k}.png", t + note.get("from", line["at"]), t + line["end"]))
            if line["cap"].startswith("This one's a made-up sample"):
                sample = (a - 0.3, t + s["length"])
            timeline.append(f"{a:7.2f}s  {sid:13} {line['cap']}")
    if sample:
        captions.append((OVER / "sample.png", *sample))
    parts.append("".join(f"[v{n}]" for n in range(len(scenes))) + f"concat=n={len(scenes)}:v=1:a=0[base]")
    last = "base"
    for j, (png, a, b) in enumerate(captions):
        c = add_input("-i", str(png))
        parts.append(f"[{last}][{c}:v]overlay=0:0:enable='gte(t,{a:.3f})*lt(t,{b:.3f})'[vc{j}]")
        last = f"vc{j}"
    parts.append(f"[{last}]format=yuv420p[vout]")
    w = add_input("-i", str(VOICE))
    parts.append(f"[{w}:a]apad=whole_dur={total:.3f},atrim=duration={total:.3f}[aout]")
    return parts, total, timeline


fc, total, timeline = build()
print("\n".join(timeline))
print(f"planned length {total:.2f} s")
if total > MAX_SECONDS:
    raise SystemExit(f"too long: {total:.1f} s > {MAX_SECONDS} s")
OUT.parent.mkdir(parents=True, exist_ok=True)
script = OUT.with_suffix(".filter.txt")
script.write_text(";\n".join(fc))
cmd = ["ffmpeg", "-y", "-v", "error", "-stats", *inputs, "-/filter_complex", str(script), "-map", "[vout]", "-map", "[aout]",
       "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS), "-movflags", "+faststart",
       "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", f"{total:.3f}", str(OUT)]
subprocess.run(cmd, check=True)
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(OUT)]))
print(f"wrote {OUT}  ffprobe duration {dur:.2f} s")
