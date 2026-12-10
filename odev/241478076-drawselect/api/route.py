"""Vercel Python Serverless Function: POST /api/route."""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.server import MAX_BODY_BYTES, handle_route_payload  # noqa: E402


class handler(BaseHTTPRequestHandler):
    """Vercel karar yönlendirme handler sınıfı (API anahtarı yalnızca sunucu tarafında okunur)."""

    def do_POST(self) -> None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = -1

        if length < 0 or length > MAX_BODY_BYTES:
            raw = json.dumps({"error": "Geçersiz veya çok büyük istek gövdesi."}, ensure_ascii=False).encode("utf-8")
            self.send_response(400)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return

        raw_body = self.rfile.read(length) if length > 0 else b"{}"
        status, payload = handle_route_payload(raw_body)
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)
