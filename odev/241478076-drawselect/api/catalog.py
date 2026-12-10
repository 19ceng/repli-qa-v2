"""Vercel Python Serverless Function: GET /api/catalog."""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.server import build_catalog_payload  # noqa: E402


class handler(BaseHTTPRequestHandler):
    """Vercel katalog listesi handler sınıfı."""

    def do_GET(self) -> None:
        raw = json.dumps(build_catalog_payload(), ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)
