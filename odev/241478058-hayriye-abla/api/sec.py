"""Vercel serverless fonksiyonu: POST /api/sec {"soru": "..."} -> karar JSON'u.

API anahtarı (GEMINI_API_KEY) yalnızca burada, Vercel ortam değişkeninde durur;
tarayıcıya hiç gönderilmez. Dönen JSON yalnızca sözleşmedeki 7 alandır.
"""
import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import secici  # noqa: E402

MAKS_GOVDE = 4096  # bayt


def cevapla(istek: BaseHTTPRequestHandler, kod: int, veri: dict) -> None:
    govde = json.dumps(veri, ensure_ascii=False).encode("utf-8")
    istek.send_response(kod)
    istek.send_header("Content-Type", "application/json; charset=utf-8")
    istek.send_header("Cache-Control", "no-store")
    istek.send_header("Content-Length", str(len(govde)))
    istek.end_headers()
    istek.wfile.write(govde)


def post_isle(istek: BaseHTTPRequestHandler) -> None:
    try:
        uzunluk = min(int(istek.headers.get("Content-Length") or 0), MAKS_GOVDE)
        soru = json.loads(istek.rfile.read(uzunluk) or b"{}").get("soru", "")
        if not isinstance(soru, str):
            soru = ""
    except (ValueError, AttributeError):
        soru = ""
    cevapla(istek, 200, secici.sec(soru))


def get_isle(istek: BaseHTTPRequestHandler) -> None:
    cevapla(istek, 200, {"ok": True, "llm": secici.anahtar_var(), "model": secici.model_adi()})


class handler(BaseHTTPRequestHandler):  # Vercel bu sınıf adını arar
    def do_POST(self):
        post_isle(self)

    def do_GET(self):
        get_isle(self)
