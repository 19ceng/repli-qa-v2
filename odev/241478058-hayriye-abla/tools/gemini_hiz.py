"""Gemini seçicinin gecikmesini ölçer: hangi istek ayarı en hızlı?

    python tools/gemini_hiz.py

Her ayar için aynı 4 soruyu gönderir, HTTP durumunu, süreyi (ms) ve seçilen klibi yazar.
Zaman aşımı 15 sn (ölçüm için; canlı sistemde ROUTER_TIMEOUT_MS geçerli).
"""
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import secici  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

SORULAR = ["sevgilimden ayrıldım çok mutsuzum", "ayın yirmisi oldu param bitti",
           "gece birde yurda dönersem ne olur", "annemle babam odamı görebilir mi"]


def dene(model, sema_turu, reasoning):
    kat = secici.katalog_yukle()
    sec = kat.secenekler()
    anahtar = secici._anahtarlar()[0]
    sureler = []
    for soru in SORULAR:
        govde = {"model": model, "messages": secici.istem_olustur(soru, sec), "temperature": 0,
                 "max_tokens": 120}
        if sema_turu == "json_schema":
            govde["response_format"] = secici.json_semasi(sec)
        elif sema_turu == "json_object":
            govde["response_format"] = {"type": "json_object"}
        if reasoning:
            govde["reasoning_effort"] = reasoning
        t0 = time.perf_counter()
        try:
            veri = secici._post(govde, anahtar, 15)
            ms = (time.perf_counter() - t0) * 1000
            icerik = veri["choices"][0]["message"]["content"]
            u = veri.get("usage", {})
            print(f"   200  {ms:6.0f} ms  {u.get('prompt_tokens')}+{u.get('completion_tokens')} tok  {icerik[:70]}")
            sureler.append(ms)
        except urllib.error.HTTPError as h:
            ms = (time.perf_counter() - t0) * 1000
            print(f"   {h.code}  {ms:6.0f} ms  {h.read()[:120]!r}")
        except Exception as e:
            print(f"   HATA {type(e).__name__} {(time.perf_counter() - t0) * 1000:.0f} ms")
        time.sleep(1)
    if sureler:
        print(f"   -> ortalama {sum(sureler) / len(sureler):.0f} ms, en kötü {max(sureler):.0f} ms")


def main():
    if not secici.anahtar_var():
        sys.exit(".env içinde GEMINI_API_KEY yok")
    for model, sema, reasoning in (
        ("gemini-3.5-flash-lite", "json_schema", "none"),
        ("gemini-3.5-flash-lite", "json_schema", None),
        ("gemini-3.5-flash-lite", "json_object", None),
        ("gemini-3.1-flash-lite", "json_schema", None),
        ("gemini-3.1-flash-lite", "json_schema", "none"),
    ):
        print(f"\n== {model} · {sema} · reasoning_effort={reasoning}")
        dene(model, sema, reasoning)


if __name__ == "__main__":
    main()
