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
if Path(track).resolve() == OUT:
    raise SystemExit(f"{OUT} is where the result goes: copy the v3 track to voice-v3.wav first and pass that")
at, (a, b), length, lead = ins["at"], ins["use"], ins["length"], ins["lead"]
TONE = "aformat=channel_layouts=stereo,highpass=f=70,highshelf=f=1800:g=7,afftdn=nr=10:nf=-58"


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
# The treated take is made first, on its own: in one long filter graph ffmpeg lost 87 ms of it, which moved every later line.
n_in, n_ins, n_lead = round(at * 48000), round(length * 48000), round(lead * 48000)
piece = OUT.with_name("insert.wav")
span = b - a
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", take, "-af",
                f"aresample=48000,atrim={a}:{b},asetpts=N/SR/TB,{chain},afade=in:d=0.03,afade=out:st={span - 0.04:.3f}:d=0.04",
                "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", str(piece)], check=True)


def pcm(src: str) -> bytes:
    return subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-f", "s16le", "-ac", "2", "-ar", "48000", "-"], capture_output=True, check=True).stdout


got = lufs(str(piece), 0, span)
if abs(got - goal) > 0.6:
    raise SystemExit(f"the treated take is {got:.1f} LUFS, wanted {goal:.1f}")
FRAME = 4  # bytes: 16 bit, 2 channels
base, voice = pcm(track), pcm(str(piece))
if abs(len(voice) / FRAME / 48000 - span) > 0.002:
    raise SystemExit(f"the treated take is {len(voice) / FRAME / 48000:.3f} s, wanted {span:.3f} s")
middle = (bytes(n_lead * FRAME) + voice).ljust(n_ins * FRAME, b"\0")
if len(middle) != n_ins * FRAME:
    raise SystemExit("the take does not fit in the space made for it")
joined = base[:n_in * FRAME] + middle + base[n_in * FRAME:]
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", "48000", "-ac", "2", "-i", "-", "-c:a", "pcm_s16le", str(OUT)], input=joined, check=True)
secs = [float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f])) for f in (track, str(OUT))]
if abs(secs[1] - secs[0] - length) > 0.002:
    raise SystemExit(f"added {secs[1] - secs[0]:.3f} s, wanted {length} s: everything after the insert would be out of sync")
print(f"wrote {OUT}: {length:.3f} s added at {at} s, take {got:.1f} LUFS, lines beside it {', '.join(f'{n:.1f}' for n in near)}")
