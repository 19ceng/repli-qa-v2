"""YouTube otomatik altyazısını (.vtt) zaman damgalı, tekrarsız satırlara çevirir.

Katalog damıtmada kullanıldı: `python tools/vtt.py <dosya.vtt> [baslangic_s bitis_s]`
YouTube'un kayan altyazısında her satır iki kez görünür; burada yalnızca yeni eklenen
kelimeler tutulur.
"""
import re
import sys

TS = re.compile(r"(\d+):(\d+):(\d+)\.(\d+) --> ")
TAG = re.compile(r"<[^>]+>")


def parse(path):
    cues, cur_t, seen_tail = [], None, ""
    for raw in open(path, encoding="utf-8"):
        line = raw.rstrip("\n")
        m = TS.match(line)
        if m:
            h, mi, s, ms = map(int, m.groups())
            cur_t = h * 3600 + mi * 60 + s + ms / 1000
            continue
        if cur_t is None or not line.strip() or "-->" in line:
            continue
        text = TAG.sub("", line).strip()
        if not text or text == seen_tail:
            continue
        cues.append((cur_t, text))
        seen_tail = text
    # ardışık tekrarları ayıkla
    out = []
    for t, text in cues:
        if out and text in out[-1][1]:
            continue
        out.append((t, text))
    return out


def window(cues, a, b):
    return " ".join(t for s, t in cues if a <= s < b)


if __name__ == "__main__":
    cues = parse(sys.argv[1])
    if len(sys.argv) == 4:
        print(window(cues, float(sys.argv[2]), float(sys.argv[3])))
    else:
        for s, t in cues:
            print(f"[{s:7.1f}] {t}")
