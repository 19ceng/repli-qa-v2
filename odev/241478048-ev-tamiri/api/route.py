"""Vercel serverless fonksiyonu: POST /api/route {"q": "..."}  ·  GET /api/route -> sağlık.

API anahtarı yalnızca Vercel ortam değişkeninde (OPENROUTER_API_KEY) durur; istemciye gitmez.
"""

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import service  # noqa: E402

MAX_BODY = 4096


class handler(BaseHTTPRequestHandler):
    def _send(self, code: int, obj: dict) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        from urllib.parse import parse_qs, urlparse
        cid = parse_qs(urlparse(self.path).query).get("clip", [""])[0]
        if cid:
            clip = service.clip_by_id(cid)
            return self._send(200 if clip else 404, clip or {"error": "katalogda yok"})
        self._send(200, service.health())

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            self._send(413, {"error": "istek çok büyük"})
            return
        try:
            q = json.loads(self.rfile.read(n) or b"{}").get("q", "")
        except (ValueError, AttributeError):
            q = ""
        self._send(200, service.handle(str(q)))
