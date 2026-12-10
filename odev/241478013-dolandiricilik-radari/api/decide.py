"""Vercel serverless fonksiyonu: POST /api/decide {"query": "..."} · GET /api/decide → yapılandırma.

API anahtarı yalnızca Vercel ortam değişkenlerinde (GEMINI_API_KEY / OPENROUTER_API_KEY) durur; istemciye gitmez.
"""

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from service import config, handle_decide  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def _json(self, code: int, obj: dict):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._json(200, config())

    def do_POST(self):
        length = min(int(self.headers.get("Content-Length") or 0), 10_000)
        ip = (self.headers.get("x-forwarded-for") or self.client_address[0]).split(",")[0].strip()
        self._json(*handle_decide(self.rfile.read(length), ip))
