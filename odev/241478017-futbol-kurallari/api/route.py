"""Vercel Python Serverless Function: POST /api/route

OpenRouter API anahtarı yalnızca Vercel ortam değişkeninden (`OPENROUTER_API_KEY`) okunur;
istemciye yalnızca 8 alanlı karar JSON'u döner (üretim yasağı).
"""
from __future__ import annotations

import json
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.engine import decide  # noqa: E402

MAX_BODY_BYTES = 32_768


class handler(BaseHTTPRequestHandler):  # noqa: N801 — Vercel standart sınıf adı
    def _send_json(self, payload: dict, status: int = HTTPStatus.OK) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self) -> None:  # noqa: N802
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length < 0 or length > MAX_BODY_BYTES:
            self._send_json({"error": "İstek gövdesi çok büyük."}, HTTPStatus.REQUEST_ENTITY_TOO_LARGE)
            return

        raw = self.rfile.read(length) if length else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
        except ValueError:
            self._send_json({"error": "Geçersiz JSON."}, HTTPStatus.BAD_REQUEST)
            return
        if not isinstance(body, dict):
            self._send_json({"error": "JSON nesnesi bekleniyor."}, HTTPStatus.BAD_REQUEST)
            return

        question = body.get("question", "")
        kw_only = bool(body.get("keyword_only", False))
        result = decide(question, use_llm=False if kw_only else None)
        self._send_json(result)

    def do_GET(self) -> None:  # noqa: N802
        self._send_json({"error": "POST kullanın."}, HTTPStatus.METHOD_NOT_ALLOWED)

    def log_message(self, fmt: str, *args) -> None:
        return
