"""Puts his Dec 25 takes into the voice track. His own voice; nothing is synthesized, sped up or reworded.

Run from the repo root:
  python3 video/genhacks/voice-splice.py <voice track> <folder with his takes> [voiceInsert | voiceEdits]   -> video/work/voice/voice.wav
  voiceInsert (v3 track -> v4) and voiceEdits (v4 track -> v5) are lists in narration.json; NARR=<file> uses another timing file, VOICE_OUT=<file> another output.
Each edit adds "length" seconds at "at" (first dropping "drop" seconds there, if set). Every join must be quiet, or the script stops.
Each take is matched to the lines beside it: a little top end (they were recorded duller), light noise reduction, then gain to their loudness.
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get("VOICE_OUT", ROOT / "video/work/voice/voice.wav")).resolve()
NARR = json.loads(Path(os.environ.get("NARR", ROOT / "video/genhacks/narration.json")).read_text())
track, takes = sys.argv[1], Path(sys.argv[2])
edits = NARR[sys.argv[3] if len(sys.argv) > 3 else "voiceEdits"]
if Path(track).resolve() == OUT:
    raise SystemExit(f"{OUT} is where the result goes: copy the input track to another name first and pass that")
RATE, FRAME = 48000, 4  # 16 bit, 2 channels


def info(src: str, start: float, dur: float, af: str) -> str:
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", src, "-vn", "-af", af, "-f", "null", "-"],
                          capture_output=True, text=True, check=True).stderr


def peak(src: str, start: float, dur: float) -> float:
    return float(re.search(r"max_volume: (-?[\d.]+|-inf)", info(src, start, dur, "volumedetect")).group(1))


def lufs(src: str, start: float, dur: float, af: str = "") -> float:
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", info(src, start, dur, af + "ebur128"))[-1])


def pcm(src: str) -> bytes:
    return subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-f", "s16le", "-ac", "2", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout


def treated(e: dict) -> bytes:
    """the take, cut to its words, matched in tone and loudness, padded to exactly e["length"]"""
    take, (a, b), at, drop = str(takes / e["take"]), e["use"], e["at"], e.get("drop", 0)
    checks = [("join before", track, at - 0.06, 0.06), ("join after", track, at + drop, 0.06), ("take start", take, a, 0.03), ("take end", take, b - 0.03, 0.03)]
    for name, src, t, d in checks:
        p = peak(src, t, d)
        if p > -42:
            raise SystemExit(f"{e['take']}: {name} is not silent ({p} dB)")
    tone = f"aformat=channel_layouts=stereo,highpass=f=70,highshelf=f={e['shelf'][0]}:g={e['shelf'][1]},afftdn=nr=10:nf=-58"
    near = [lufs(track, s, t - s) for s, t in e["matchTo"]]
    goal = sum(near) / len(near)
    gain = goal - lufs(take, a, b - a, tone + ",")
    for _ in range(4):  # the limiter takes a little loudness away, so measure and correct
        chain = f"{tone},volume={gain:.2f}dB,alimiter=limit={10 ** (-4.2 / 20):.4f}:attack=3:release=60:level=disabled"
        gain += goal - lufs(take, a, b - a, chain + ",")
    # Made on its own first: in one long filter graph ffmpeg lost 87 ms of it, which moved every later line.
    piece, span = OUT.with_name(f"insert-{Path(e['take']).stem}.wav"), b - a
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", take, "-af",
                    f"aresample={RATE},atrim={a}:{b},asetpts=N/SR/TB,{chain},afade=in:d=0.03,afade=out:st={span - 0.04:.3f}:d=0.04",
                    "-ac", "2", "-ar", str(RATE), "-c:a", "pcm_s16le", str(piece)], check=True)
    got, voice = lufs(str(piece), 0, span), pcm(str(piece))
    if abs(got - goal) > 0.6:
        raise SystemExit(f"{e['take']} came out at {got:.1f} LUFS, wanted {goal:.1f}")
    if abs(len(voice) / FRAME / RATE - span) > 0.002:
        raise SystemExit(f"{e['take']} came out {len(voice) / FRAME / RATE:.3f} s long, wanted {span:.3f} s")
    size = round(e["length"] * RATE) * FRAME
    out = (bytes(round(e["lead"] * RATE) * FRAME) + voice).ljust(size, b"\0")
    if len(out) != size:
        raise SystemExit(f"{e['take']} does not fit in the space made for it")
    print(f"{e['take']}: at {at} s, drops {drop} s, adds {e['length']} s, {got:.1f} LUFS, lines beside it {', '.join(f'{n:.1f}' for n in near)}")
    return out


base, parts, pos = pcm(track), [], 0
for e in sorted(edits, key=lambda x: x["at"]):
    cut = round(e["at"] * RATE) * FRAME
    parts += [base[pos:cut], treated(e)]
    pos = cut + round(e.get("drop", 0) * RATE) * FRAME
joined = b"".join([*parts, base[pos:]])
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-c:a", "pcm_s16le", str(OUT)], input=joined, check=True)
added, want = (len(pcm(str(OUT))) - len(base)) / FRAME / RATE, sum(e["length"] - e.get("drop", 0) for e in edits)
if abs(added - want) > 0.002:
    raise SystemExit(f"added {added:.3f} s, wanted {want:.3f} s: everything after the edits would be out of sync")
print(f"wrote {OUT}: {added:+.3f} s")
