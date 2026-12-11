"""Vercel serverless uç noktası: GET /api/decide?q=... veya POST {"query": "..."}.

API anahtarı yalnızca sunucu ortam değişkenindedir; istemciye asla gönderilmez.
"""

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from decision import decide  # noqa: E402
from llm_select import from_env  # noqa: E402

SELECTOR = from_env()
MAX_BODY = 4096


class handler(BaseHTTPRequestHandler):  # Vercel Python çalışma zamanı bu adı arar
    def _send(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        query = parse_qs(urlparse(self.path).query).get("q", [""])[0]
        self._send(200, decide(query, SELECTOR))

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            self._send(413, {"error": "istek çok büyük"})
            return
        try:
            query = json.loads(self.rfile.read(length) or b"{}").get("query", "")
        except (ValueError, AttributeError):
            query = ""
        self._send(200, decide(query, SELECTOR))

    def log_message(self, *args) -> None:  # soruları loglamıyoruz (gizlilik)
        pass
