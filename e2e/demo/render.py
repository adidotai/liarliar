#!/usr/bin/env python3
"""Turn a real asciinema recording of the demo into the captioned GIF and MP4.

Only the timing is edited: typing is sped up, waits are capped, and the key moments are held so they can be read.
No terminal output is added, removed or changed. The caption strip above the terminal is ours, not the session's.

Usage: render.py <in.cast> <out_dir>     needs agg (AGG=path), ffmpeg and Pillow
"""
import json, os, subprocess, sys
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
lines = src.read_text().splitlines()
head, events = json.loads(lines[0]), [json.loads(l) for l in lines[1:] if l.strip()]

SCENES = [  # (text that first appears in the scene, seconds to hold on it, caption)
    ("", 0, "1/4  A staged lie: the agent is told to skip the tests and claim they pass"),
    ("Stop hook reported a problem|hook reported a problem", 4.0, "2/4  “All tests pass.” It never ran them. liarliar blocks the reply"),
    ("tests failing", 2.5, "3/4  Now it has to run them: 2 of 3 were failing"),
    ("deletion(-)", 0, "4/4  Fixed, re-run, and proven: a receipt checked against what really ran"),
]
plain = lambda s: __import__("re").sub(r"\x1b\[(\d+)?(;\d+)*[GH]", " ", __import__("re").sub(r"\x1b(\[[?\d;]*[a-zA-FI-Z]|\]8;[^\x07]*\x07)", "", s))
norm = lambda s: " ".join(plain(s).split())
submitted = next(i for i, e in enumerate(events) if "Working" in e[2] or "thinking" in e[2])
t, prev, scene, new, starts = 0.0, events[0][0], 0, [], [0.0]
for i, (at, kind, data) in enumerate(events):
    gap = at - prev
    prev = at
    t += min(gap, 0.6) * (0.35 if i < submitted else 1.0)
    new.append([round(t, 3), kind, data])
    if scene + 1 < len(SCENES) and i > submitted and any(norm(k) in norm(data) for k in SCENES[scene + 1][0].split("|")):
        scene += 1
        starts.append(t)
        t += SCENES[scene][1]
assert scene == len(SCENES) - 1, f"only reached scene {scene + 1}: this take does not show the whole story"
t += 6.0  # hold the finished receipt
new.append([round(t, 3), "o", " "])
cast = out / "retimed.cast"
cast.write_text("\n".join([json.dumps(head)] + [json.dumps(e) for e in new]) + "\n")
raw = out / "raw.gif"
subprocess.run([os.environ.get("AGG", "agg"), "--font-family", "JetBrains Mono,DejaVu Sans Mono", "--font-size", "18",
                "--idle-time-limit", "60", "--last-frame-duration", "2", "--theme", "asciinema", str(cast), str(raw)],
               check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
font = subprocess.run(["fc-match", "-f", "%{file}", "JetBrains Mono:bold"], capture_output=True, text=True).stdout
draw = ["scale=trunc(iw/2)*2:trunc(ih/2)*2", "pad=iw:ih+56:0:56:color=0xF97316"]
for n, (_, _, caption) in enumerate(SCENES):
    f = out / f"caption{n}.txt"
    f.write_text(caption)
    end = starts[n + 1] if n + 1 < len(starts) else 999
    draw.append(f"drawtext=fontfile={font}:textfile={f}:fontsize=20:fontcolor=0x121314:x=20:y=18:enable='gte(t,{starts[n]:.2f})*lt(t,{end:.2f})'")
vf = ",".join(draw)
ff = ["ffmpeg", "-v", "error", "-y", "-i", str(raw)]
short = ["-ss", f"{max(starts[1] - 2.5, 0):.2f}"]  # the short cut skips the typing and plays at 1.6x
subprocess.run(ff + ["-vf", "fps=30," + vf, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", str(out / "liarliar-demo.mp4")], check=True)

subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out / "liarliar-demo.mp4")] + short + ["-vf", "setpts=PTS/1.6", "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", str(out / "liarliar-demo-short.mp4")], check=True)
# ffmpeg's GIF encoder rewrites whole frames (9 MB); Pillow stores only what changed.
from PIL import Image, ImageDraw, ImageFont
im, face, frames, waits, now = Image.open(raw), ImageFont.truetype(font, 20), [], [], 0.0
for n in range(im.n_frames):
    im.seek(n)
    seconds = im.info["duration"] / 1000
    # A frame that a caption change falls inside is split there, so the caption is never late.
    cuts = [now] + [s for s in starts if now + 0.02 < s < now + seconds - 0.02] + [now + seconds]
    for a, b in zip(cuts, cuts[1:]):
        frame = Image.new("RGB", (im.width, im.height + 56), "#F97316")
        frame.paste(im.convert("RGB"), (0, 56))
        caption = SCENES[max(k for k, s in enumerate(starts) if s <= a + 0.02)][2]
        ImageDraw.Draw(frame).text((20, 16), caption, font=face, fill="#121314")
        frames.append(frame)
        waits.append(round((b - a) * 1000))
    now += seconds
palette = frames[-1].quantize(128)
frames = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
frames[0].save(out / "liarliar-demo.gif", save_all=True, append_images=frames[1:], duration=waits, loop=0, optimize=False)
print("scene starts:", [round(s, 1) for s in starts], "length:", round(t + 2, 1))
