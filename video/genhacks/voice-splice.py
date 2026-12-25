"""v4: puts his Dec 25 take into the v3 voice track (narration.json "voiceInsert"). His own voice; nothing is synthesized, sped up or reworded.

Run from the repo root: python3 video/genhacks/voice-splice.py <v3 voice.wav> <folder with his takes>   -> video/work/voice/voice.wav
The insert point and both ends of the take must be quiet, or the script stops. The take is matched to the lines beside it:
a little top end (it was recorded duller), light noise reduction, then gain to their loudness with the peaks held at the track's own peak.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "video/work/voice/voice.wav"
ins = json.loads((ROOT / "video/genhacks/narration.json").read_text())["voiceInsert"]
track, take = sys.argv[1], str(Path(sys.argv[2]) / ins["take"])
at, (a, b), length, lead = ins["at"], ins["use"], ins["length"], ins["lead"]
TONE = "highpass=f=70,highshelf=f=1800:g=7,afftdn=nr=10:nf=-58"


def info(src: str, start: float, dur: float, af: str) -> str:
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", src, "-vn", "-af", af, "-f", "null", "-"],
                          capture_output=True, text=True, check=True).stderr


def peak(src: str, start: float, dur: float) -> float:
    return float(re.search(r"max_volume: (-?[\d.]+|-inf)", info(src, start, dur, "volumedetect")).group(1))


def lufs(src: str, start: float, dur: float, af: str = "") -> float:
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", info(src, start, dur, af + "ebur128"))[-1])


for name, src, t in (("insert point", track, at - 0.06), ("take start", take, a), ("take end", take, b - 0.03)):
    p = peak(src, t, 0.12 if src == track else 0.03)
    if p > -42:
        raise SystemExit(f"{name} is not silent ({p} dB)")

near = [lufs(track, s, e - s) for s, e in ins["matchTo"]]
goal = sum(near) / len(near)
gain = goal - lufs(take, a, b - a, TONE + ",")
for _ in range(4):  # the limiter takes a little loudness away, so measure and correct
    chain = f"{TONE},volume={gain:.2f}dB,alimiter=limit={10 ** (-4.2 / 20):.4f}:attack=3:release=60:level=disabled"
    got = lufs(take, a, b - a, chain + ",")
    gain += goal - got
fc = (f"[0:a]aresample=48000,aformat=channel_layouts=stereo,asplit[x][y];[x]atrim=end={at},asetpts=PTS-STARTPTS[p];[y]atrim=start={at},asetpts=PTS-STARTPTS[q];"
      f"[1:a]atrim={a}:{b},asetpts=PTS-STARTPTS,aresample=48000,{chain},afade=in:d=0.03,afade=out:st={b - a - 0.04:.3f}:d=0.04,"
      f"adelay={round(lead * 1000)}:all=1,apad=whole_dur={length},atrim=duration={length},aformat=channel_layouts=stereo[m];"
      f"[p][m][q]concat=n=3:v=0:a=1[o]")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", track, "-i", take, "-filter_complex", fc, "-map", "[o]", "-c:a", "pcm_s16le", str(OUT)], check=True)
print(f"wrote {OUT}: {length:.3f} s added at {at} s, take {got:.1f} LUFS, lines beside it {', '.join(f'{n:.1f}' for n in near)}")
