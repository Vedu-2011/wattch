"""His voice track for v3: the finished v2 audio with one sentence taken out (narration.json "voiceCut"). Nothing is synthesized.

Run from the repo root: python3 video/genhacks/voice-cut.py <v2 file with audio>   -> video/work/voice/voice.wav
Both ends of the cut must be silent, so there is no click and no clipped word; the script checks that and stops if not.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "video/work/voice/voice.wav"
a, b = json.loads((ROOT / "video/genhacks/narration.json").read_text())["voiceCut"]["remove"]
src = sys.argv[1]

for t in (a, b):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-ss", f"{t - 0.06:.3f}", "-t", "0.12", "-i", src, "-vn", "-af", "volumedetect", "-f", "null", "-"],
                         capture_output=True, text=True, check=True).stderr
    peak = float(re.search(r"max_volume: (-?[\d.]+|-inf)", err).group(1))
    if peak > -45:
        raise SystemExit(f"cut point {t}s is not silent ({peak} dB)")
OUT.parent.mkdir(parents=True, exist_ok=True)
fc = f"[0:a]aresample=48000,asplit[x][y];[x]atrim=end={a},asetpts=PTS-STARTPTS[p];[y]atrim=start={b},asetpts=PTS-STARTPTS[q];[p][q]concat=n=2:v=0:a=1[o]"
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", src, "-filter_complex", fc, "-map", "[o]", str(OUT)], check=True)
print(f"wrote {OUT} (removed {a}-{b} s)")
