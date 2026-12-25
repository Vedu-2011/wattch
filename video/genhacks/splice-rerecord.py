"""Dec 23 fix: swaps in Vedhanth's re-recorded lines (his own voice, no AI voice) for the "listed first" claim.

  s1-card-0     = rerecord-dec23.m4a 1.60-9.90 s   "The Houston power plan with the lowest advertised price costs a home like this
                                                    $372 more a year than the best one."
  s3-reveal-0   = rerecord-dec23.m4a 10.25-14.95 s "Here's that plan. The state site hides it unless you pick Show All Plans."
                  + a short pause + the Dec 22 take of the same line from 2.68 s on ("The sticker says six point one cents,")

The Dec 22 wavs are kept in video/work/voice/dec22/ (the script always reads from there, so it can be run again).
Each new piece is brought to the loudness of the line it replaces (EBU R128 integrated), then compose.py loudnorms the mix.
Run from the repo root: python3 video/genhacks/splice-rerecord.py
"""
import json
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VOICE = ROOT / "video/work/voice"
KEEP = VOICE / "dec22"
TAKE = Path.home() / "Hackathons/_coord/out/wattch/voice/rerecord-dec23.m4a"
TMP = VOICE / ".splice"
SR = 48000
LINE1 = (1.60, 9.90)
LINE3_HEAD = (10.25, 14.95)
LINE3_OLD_TAIL_FROM = 2.68  # "The sticker says" starts at 2.72 s in the Dec 22 s3-reveal-0.wav (whisper + RMS envelope)
PAUSE = 0.40  # his Dec 22 pause before "The sticker says" was about 0.55 s
FADE = 0.015


def lufs(path: Path) -> float:
    out = subprocess.run(["ffmpeg", "-v", "info", "-i", str(path), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", out)[-1])


def ff(*args: str) -> None:
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)


def cut(src: Path, start: float, end: float | None, dst: Path) -> None:
    span = ["-ss", f"{start:.3f}"] + (["-to", f"{end:.3f}"] if end is not None else [])
    dur = (end - start) if end is not None else float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(src)])) - start
    ff(*span, "-i", str(src), "-af", f"afade=in:d={FADE},afade=out:st={dur - FADE:.3f}:d={FADE}", "-ar", str(SR), "-ac", "1", str(dst))


def gain_to(src: Path, target: float, dst: Path) -> None:
    ff("-i", str(src), "-af", f"volume={target - lufs(src):.2f}dB", "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", str(dst))


def duration(path: Path) -> float:
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]))


KEEP.mkdir(exist_ok=True)
TMP.mkdir(exist_ok=True)
for name in ("s1-card-0.wav", "s3-reveal-0.wav"):
    if not (KEEP / name).exists():
        shutil.copy2(VOICE / name, KEEP / name)

# line 01: whole new take
cut(TAKE, *LINE1, TMP / "l1.wav")
gain_to(TMP / "l1.wav", lufs(KEEP / "s1-card-0.wav"), VOICE / "s1-card-0.wav")

# line 03: new first sentence + pause + the rest of the Dec 22 take
cut(TAKE, *LINE3_HEAD, TMP / "head.wav")
cut(KEEP / "s3-reveal-0.wav", LINE3_OLD_TAIL_FROM, None, TMP / "tail.wav")
gain_to(TMP / "head.wav", lufs(TMP / "tail.wav"), TMP / "head-n.wav")
parts = [TMP / "head-n.wav", TMP / "tail.wav"]
ff("-i", str(parts[0]), "-i", str(parts[1]), "-filter_complex",
   f"[0:a]apad=pad_dur={PAUSE}[h];[h][1:a]concat=n=2:v=0:a=1[out]", "-map", "[out]", "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le",
   str(VOICE / "s3-reveal-0.wav"))

durs = json.loads((VOICE / "durations.json").read_text())
for wav in sorted(VOICE.glob("*.wav")):
    durs[wav.stem] = round(duration(wav), 3)
(VOICE / "durations.json").write_text(json.dumps(durs, indent=1))
shutil.rmtree(TMP)
for name in ("s1-card-0", "s3-reveal-0"):
    print(f"{name}: {durs[name]:.2f} s, {lufs(VOICE / (name + '.wav')):.1f} LUFS (Dec 22 take: {duration(KEEP / (name + '.wav')):.2f} s, "
          f"{lufs(KEEP / (name + '.wav')):.1f} LUFS)")
