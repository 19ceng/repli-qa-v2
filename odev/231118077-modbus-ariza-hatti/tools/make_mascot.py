#!/usr/bin/env python3
"""Maskot klipleri (çevrimdışı, bir kez üretilir — soru anında hiçbir şey üretilmez).

  clips/WAIT_LOOP.mp4   : nöbetçi teknisyen osiloskopla hattı dinler (sessiz, 6 sn, dikişsiz döngü)
  clips/FALLBACK_01.mp4 : "bunu katalogda bulamadım" tepki klibi (catalog.json'daki FALLBACK_01 transkripti)

Çizim Pillow, ses macOS `say -v Yelda`, kodlama ffmpeg. Kullanım: python3 tools/make_mascot.py
"""

import json
import math
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "clips"
W, H, FPS = 1280, 720, 12
BG, PANEL, LINE = (11, 15, 13), (17, 24, 20), (31, 44, 37)
TEXT, MUTED, A, B = (228, 239, 232), (138, 160, 148), (80, 255, 160), (255, 179, 71)
SKIN, HAT, VEST, SHIRT = (233, 189, 150), (255, 196, 0), (255, 120, 30), (52, 78, 110)
SANS = "/System/Library/Fonts/HelveticaNeue.ttc"
f_sub = ImageFont.truetype(SANS, 30)
f_small = ImageFont.truetype(SANS, 22)
f_title = ImageFont.truetype(SANS, 26, index=1)


def uart_bits(data: bytes):
    bits = [1] * 8
    for b in data:
        d = [(b >> i) & 1 for i in range(8)]
        bits += [0, *d, sum(d) % 2, 1]  # 8E1
    return bits + [1] * 8


BITS = uart_bits(bytes.fromhex("010300000001840A"))


def scope(d, x0, y0, w, h, offset):
    d.rounded_rectangle([x0 - 16, y0 - 16, x0 + w + 16, y0 + h + 52], radius=18, fill=(40, 46, 44), outline=(70, 80, 76), width=3)
    d.rectangle([x0, y0, x0 + w, y0 + h], fill=(6, 16, 11))
    for gx in range(x0, x0 + w, 40):
        d.line([gx, y0, gx, y0 + h], fill=(20, 40, 30))
    for gy in range(y0, y0 + h, 40):
        d.line([x0, gy, x0 + w, gy], fill=(20, 40, 30))
    for color, hi, lo in ((A, y0 + h * .22, y0 + h * .45), (B, y0 + h * .78, y0 + h * .55)):
        pts = [(x0 + x, hi if BITS[((x + offset) // 7) % len(BITS)] else lo) for x in range(0, w + 1, 2)]
        d.line(pts, fill=color, width=3)
    d.text((x0, y0 + h + 14), "A", font=f_small, fill=A)
    d.text((x0 + 30, y0 + h + 14), "B", font=f_small, fill=B)
    d.text((x0 + 70, y0 + h + 14), "19200 · 8E1", font=f_small, fill=MUTED)


def technician(d, cx, cy, t, talking=False, look=0.0):
    # gövde + yelek
    d.rounded_rectangle([cx - 120, cy + 70, cx + 120, cy + 330], radius=60, fill=SHIRT)
    d.polygon([(cx - 105, cy + 90), (cx - 30, cy + 90), (cx - 20, cy + 320), (cx - 110, cy + 320)], fill=VEST)
    d.polygon([(cx + 105, cy + 90), (cx + 30, cy + 90), (cx + 20, cy + 320), (cx + 110, cy + 320)], fill=VEST)
    for yy in (cy + 200, cy + 250):
        d.line([cx - 108, yy, cx - 22, yy], fill=(230, 230, 230), width=8)
        d.line([cx + 22, yy, cx + 108, yy], fill=(230, 230, 230), width=8)
    # prob tutan kol (ritmik)
    ang = -0.35 + 0.08 * math.sin(t * 2 * math.pi * 0.5)
    ex, ey = cx + 110, cy + 130
    hx, hy = ex + 150 * math.cos(ang), ey + 150 * math.sin(ang)
    d.line([ex, ey, hx, hy], fill=SHIRT, width=34)
    d.ellipse([hx - 20, hy - 20, hx + 20, hy + 20], fill=SKIN)
    px, py = hx + 70 * math.cos(ang), hy + 70 * math.sin(ang)
    d.line([hx, hy, px, py], fill=(30, 30, 30), width=10)
    d.ellipse([px - 6, py - 6, px + 6, py + 6], fill=(220, 40, 40))
    # baş
    d.ellipse([cx - 80, cy - 80, cx + 80, cy + 90], fill=SKIN)
    blink = (t * FPS) % 46 < 3
    for ex_ in (cx - 30 + look * 10, cx + 30 + look * 10):
        if blink:
            d.line([ex_ - 10, cy, ex_ + 10, cy], fill=(40, 30, 30), width=4)
        else:
            d.ellipse([ex_ - 9, cy - 12, ex_ + 9, cy + 10], fill=(40, 30, 30))
    d.arc([cx - 40, cy - 34, cx - 14, cy - 22], 200, 340, fill=(90, 60, 40), width=4)
    d.arc([cx + 14, cy - 34, cx + 40, cy - 22], 200, 340, fill=(90, 60, 40), width=4)
    if talking:
        open_ = 6 + 10 * abs(math.sin(t * 2 * math.pi * 3.1))
        d.ellipse([cx - 20, cy + 38, cx + 20, cy + 38 + open_], fill=(120, 40, 40))
    else:
        d.arc([cx - 24, cy + 30, cx + 24, cy + 56], 20, 160, fill=(120, 40, 40), width=5)
    # baret
    d.chord([cx - 92, cy - 120, cx + 92, cy + 30], 180, 360, fill=HAT)
    d.rounded_rectangle([cx - 110, cy - 50, cx + 110, cy - 30], radius=10, fill=HAT)
    d.rectangle([cx - 10, cy - 118, cx + 10, cy - 50], fill=(235, 175, 0))


def header(d, right):
    d.rectangle([0, 0, W, 60], fill=PANEL)
    d.line([0, 60, W, 60], fill=LINE)
    d.ellipse([28, 22, 44, 38], fill=A)
    d.text((58, 16), "MODBUS ARIZA HATTI · nöbetçi teknisyen", font=f_title, fill=TEXT)
    tw = d.textlength(right, font=f_small)
    d.text((W - 32 - tw, 19), right, font=f_small, fill=A)


def wrap(text, font, width, d):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = f"{cur} {w}".strip()
        if d.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    return lines + [cur]


def encode(frames, dest, audio=None, seconds=None):
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
           "-r", str(FPS), "-i", "-"]
    cmd += ["-i", str(audio), "-af", f"apad=whole_dur={seconds}", "-c:a", "aac", "-b:a", "48k", "-ac", "1"] if audio else ["-an"]
    cmd += ["-c:v", "libx264", "-preset", "slow", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    cmd += ["-t", str(seconds)] if seconds else []
    p = subprocess.Popen(cmd + [str(dest)], stdin=subprocess.PIPE)
    for img in frames:
        p.stdin.write(img.tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError(dest)


def wait_frames(seconds=6):
    n = seconds * FPS
    period = len(BITS) * 7
    msgs = ["hat dinleniyor…", "CRC hesaplanıyor…", "katalogda doğru aralık aranıyor…"]
    for f in range(n):
        t = f / FPS
        img = Image.new("RGB", (W, H), BG)
        d = ImageDraw.Draw(img)
        header(d, "BEKLEYİN")
        scope(d, 640, 150, 560, 300, int(period * f / n))
        technician(d, 300, 300, t, look=0.6)
        m = msgs[int(len(msgs) * f / n)]
        d.text((640, 560), m, font=f_sub, fill=TEXT)
        yield img


def fallback_frames(text, seconds):
    sents = [s.strip() + "." for s in text.replace("?", ".").split(".") if s.strip()]
    total = sum(len(s) for s in sents)
    talk_end = seconds - 0.6
    for f in range(int(seconds * FPS)):
        t = f / FPS
        img = Image.new("RGB", (W, H), BG)
        d = ImageDraw.Draw(img)
        header(d, "FALLBACK_01")
        scope(d, 700, 150, 500, 220, f * 3)
        technician(d, 330, 290, t, talking=t < talk_end, look=-0.2)
        acc, cur = 0.0, sents[-1]
        for s in sents:
            acc += len(s) / total * talk_end
            if t <= acc:
                cur = s
                break
        lines = wrap(cur, f_sub, W - 140, d)
        y0 = H - 40 - 40 * len(lines)
        d.rounded_rectangle([50, y0 - 18, W - 50, H - 22], radius=16, fill=(0, 0, 0), outline=LINE)
        for i, ln in enumerate(lines):
            tw = d.textlength(ln, font=f_sub)
            d.text(((W - tw) / 2, y0 + i * 40), ln, font=f_sub, fill=TEXT)
        yield img


def main():
    OUT.mkdir(exist_ok=True)
    cat = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
    fb = next(c for c in cat["clips"] if c["clip_id"] == cat["fallback_clip_id"])
    encode(wait_frames(), OUT / "WAIT_LOOP.mp4")
    with tempfile.TemporaryDirectory() as tmp:
        aiff = Path(tmp) / "fb.aiff"
        subprocess.run(["say", "-v", "Yelda", "-r", "185", "-o", str(aiff), fb["transcript"]], check=True)
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(aiff)],
                                   capture_output=True, text=True).stdout)
        seconds = fb["end_s"] - fb["start_s"]
        if dur > seconds - 0.3:
            raise SystemExit(f"Ses {dur:.1f} sn, klip süresi {seconds} sn: katalogdaki end_s'yi büyütün")
        encode(fallback_frames(fb["transcript"], seconds), OUT / "FALLBACK_01.mp4", aiff, seconds)
    for p in sorted(OUT.glob("*.mp4")):
        print(f"{p.name:20s} {p.stat().st_size / 1024:6.0f} KB")


if __name__ == "__main__":
    main()
