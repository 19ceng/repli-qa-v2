#!/usr/bin/env python3
"""ÇEVRİMDIŞI üretim: bekleme döngüsü (LOOP_RADAR) ve kapsam dışı kartı (FALLBACK_KAPSAM_DISI).

Bu iki video soru anında DEĞİL, bir kez önceden üretilip klipler/ altına konur (ödev kuralı 1).
Gereksinim: pip install pillow imageio-ffmpeg     Çalıştırma: python tools/make_media.py
"""

from __future__ import annotations

import math
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "klipler"
W, H, FPS = 640, 360, 15
BG, GREEN, DIM, FG, AMBER = (8, 14, 12), (60, 230, 130), (30, 80, 55), (230, 236, 232), (245, 170, 50)


def font(name, size):
    try:
        return ImageFont.truetype(f"C:/Windows/Fonts/{name}", size)
    except OSError:
        return ImageFont.load_default()


F_BIG, F_MID, F_SMALL = font("segoeuib.ttf", 26), font("segoeui.ttf", 19), font("consola.ttf", 15)
BLIPS = [(0.55, 70), (2.1, 110), (3.9, 55), (5.0, 95)]  # (açı rad, yarıçap) — şüpheli sinyaller


def radar_frame(t: float, dur: float) -> Image.Image:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    cx, cy, r = 200, 185, 140
    for k in range(1, 5):
        rr = r * k / 4
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=DIM, width=1)
    d.line([cx - r, cy, cx + r, cy], fill=DIM)
    d.line([cx, cy - r, cx, cy + r], fill=DIM)
    sweep = 2 * math.pi * (t / dur)  # döngü başı ve sonu aynı kare → kesintisiz loop
    for i in range(28):  # iz bırakan tarama hüzmesi
        a = sweep - i * 0.035
        g = int(230 * (1 - i / 28))
        d.line([cx, cy, cx + r * math.cos(a), cy + r * math.sin(a)], fill=(20, g, 90), width=3)
    for a, rad in BLIPS:
        since = (sweep - a) % (2 * math.pi)
        glow = max(0.0, 1 - since / 2.5)
        if glow > 0:
            x, y = cx + rad * math.cos(a), cy + rad * math.sin(a)
            s = 4 + 4 * glow
            d.ellipse([x - s, y - s, x + s, y + s], fill=(int(255 * glow), int(80 + 100 * glow), 40))
    d.text((380, 110), "DOLANDIRICILIK", font=F_BIG, fill=FG)
    d.text((380, 142), "RADARI", font=F_BIG, fill=GREEN)
    dots = "." * (int(t * 2) % 4)
    d.text((380, 200), f"katalog taranıyor{dots}", font=F_SMALL, fill=GREEN)
    d.text((380, 226), "cevap üretilmez,", font=F_MID, fill=FG)
    d.text((380, 252), "hazır parçadan seçilir.", font=F_MID, fill=FG)
    return img


def card_frame(t: float, dur: float) -> Image.Image:
    img = Image.new("RGB", (W, H), (22, 16, 8))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 46], fill=AMBER)
    d.text((18, 9), "KAPSAM DIŞI", font=F_BIG, fill=(20, 14, 4))
    lines = ["Bu radar yalnızca dolandırıcılık", "şüphesi taşıyan durumlara bakar.", "",
             "Başına gelen şüpheli mesajı,", "aramayı ya da ilanı anlat."]
    shown = int(len(lines) * min(1, t / (dur * 0.4))) + 1
    for i, line in enumerate(lines[:shown]):
        d.text((40, 90 + i * 34), line, font=F_MID if i < 2 else F_MID, fill=FG)
    d.rectangle([0, H - 6, int(W * t / dur), H], fill=AMBER)
    return img


def ping_wav(path: Path, dur: float, at: list[float]):
    rate = 22050
    frames = bytearray()
    for i in range(int(rate * dur)):
        t = i / rate
        amp = sum(0.25 * math.exp(-(t - a) * 9) for a in at if 0 <= t - a < 0.6)
        frames += struct.pack("<h", int(32767 * amp * math.sin(2 * math.pi * 1320 * t)))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(rate)
        w.writeframes(bytes(frames))


def render(name: str, fn, dur: float, pings: list[float] | None):
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        for i in range(int(dur * FPS)):
            fn(i / FPS, dur).save(tmp / f"{i:04d}.png")
        cmd = [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(tmp / "%04d.png")]
        if pings:
            ping_wav(tmp / "a.wav", dur, pings)
            cmd += ["-i", str(tmp / "a.wav"), "-c:a", "aac", "-b:a", "48k", "-shortest"]
        cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-movflags", "+faststart", str(OUT / f"{name}.mp4")]
        subprocess.run(cmd, check=True)
    print(name, (OUT / f"{name}.mp4").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    # Ping, hüzme sinyalin üstünden geçtiği anda çalar.
    render("LOOP_RADAR", radar_frame, 6.0, [a / (2 * math.pi) * 6.0 for a, _ in BLIPS])
    render("FALLBACK_KAPSAM_DISI", card_frame, 12.0, None)
