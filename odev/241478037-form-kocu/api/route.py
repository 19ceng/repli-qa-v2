"""Vercel serverless fonksiyonu: POST /api/route  {"q": "..."}  ->  serve() çıktısı.

API anahtarı yalnızca sunucuda (Vercel ortam değişkeni OPENROUTER_API_KEY) durur;
tarayıcıya hiçbir zaman gönderilmez. Cevap SPEC §4 sözleşmesi + katalog kaydıdır.
"""
import json
import sys
import time
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.form_kocu.llm import OpenRouterSelector  # noqa: E402
from src.form_kocu.router import serve  # noqa: E402

CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
SELECTOR = OpenRouterSelector()

# Kötüye kullanım freni (ücretsiz katman + 2 $ limitli anahtar): IP başına dakikada 20 soru.
_LIMIT, _WINDOW = 20, 60.0
_hits = {}


def rate_ok(ip, now=None):
    now = now or time.time()
    recent = [t for t in _hits.get(ip, []) if now - t < _WINDOW]
    if len(recent) >= _LIMIT:
        _hits[ip] = recent
        return False
    recent.append(now)
    _hits[ip] = recent
    return True


def handle(query, ip="local"):
    """(status, body) döner; yerel geliştirme sunucusu da bunu kullanır."""
    if not rate_ok(ip):
        return 429, {"error": "Çok fazla istek; bir dakika sonra tekrar dene."}
    return 200, serve(query or "", CATALOG, llm=SELECTOR)


class handler(BaseHTTPRequestHandler):
    def _send(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _ip(self):
        fwd = self.headers.get("x-forwarded-for", "")
        return fwd.split(",")[0].strip() or self.client_address[0]

    def do_POST(self):
        n = int(self.headers.get("content-length") or 0)
        try:
            q = json.loads(self.rfile.read(min(n, 4096)).decode("utf-8") or "{}").get("q", "")
        except (ValueError, AttributeError):
            q = ""
        self._send(*handle(str(q), self._ip()))

    def do_GET(self):
        q = parse_qs(urlparse(self.path).query).get("q", [""])[0]
        self._send(*handle(q, self._ip()))
