"""Vercel serverless fonksiyonu: POST /api/decide  {"query": "..."}  ->  karar sözleşmesi.

API anahtarı (GEMINI_API_KEY) yalnızca burada, sunucu tarafında okunur; tarayıcıya gitmez.
"""
import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src.service import MAX_BODY, handle_decide  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def _send(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length <= MAX_BODY else None
        self._send(*handle_decide(raw))

    def do_GET(self):
        self._send(405, {"error": "POST kullanin"})

    def log_message(self, fmt, *args):
        pass
