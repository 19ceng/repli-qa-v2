"""Vercel Python sunucu fonksiyonu: GET /api/route → durum, POST /api/route → seçim (JSON sözleşmesi)."""

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from app import route_body, status  # noqa: E402


class handler(BaseHTTPRequestHandler):  # Vercel bu sınıf adını arar
    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._json(200, status())

    def do_POST(self):
        length = min(int(self.headers.get("Content-Length", 0) or 0), 4096)
        code, obj = route_body(self.rfile.read(length))
        self._json(code, obj)
