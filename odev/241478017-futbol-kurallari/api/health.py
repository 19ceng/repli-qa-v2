"""Vercel Python Serverless Function: GET /api/health

Sunucu çalışma modunu bildirir; API anahtarını ASLA dışarı vermez.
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

from src.config import Settings  # noqa: E402


class handler(BaseHTTPRequestHandler):  # noqa: N801 — Vercel standart sınıf adı
    def do_GET(self) -> None:  # noqa: N802
        cfg = Settings.from_env()
        payload = {
            "status": "ok",
            "mode": "jev-system-one" if cfg.llm_enabled else "keyword-only",
            "llm_enabled": cfg.llm_enabled,
            "model": cfg.model if cfg.llm_enabled else None,
        }
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt: str, *args) -> None:
        return
