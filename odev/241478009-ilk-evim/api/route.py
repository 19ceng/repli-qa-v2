"""Vercel serverless fonksiyonu: POST /api/route  {"query": "..."}  -> yönlendirici JSON'u.
API anahtarı yalnızca Vercel ortam değişkenlerindedir; istemciye hiç gönderilmez."""

import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from app import route_from_body, send_json  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        code, obj = route_from_body(self.rfile.read(min(length, 4096)))
        send_json(self, code, obj)
