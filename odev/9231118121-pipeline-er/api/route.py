"""Vercel Python serverless function: POST /api/route {"query": "..."} -> routing + clip.

The OpenRouter key is read from the server environment inside src/selector.py and never
leaves the server. GET returns a small health payload.
"""

from __future__ import annotations

import json
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.clips import clips_by_id  # noqa: E402
from src.engine import build_response  # noqa: E402

MAX_BODY_BYTES = 64 * 1024


class handler(BaseHTTPRequestHandler):  # Vercel looks for a class named `handler`
    server_version = "PipelineER/2"

    def log_message(self, format, *args):  # keep test output quiet
        pass

    def _json(self, status: int, payload: dict) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        self._json(HTTPStatus.OK, {"status": "ok", "clips": len(clips_by_id()), "usage": "POST {\"query\": \"...\"}"})

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self._json(HTTPStatus.BAD_REQUEST, {"error": "invalid Content-Length"})
        if length < 0 or length > MAX_BODY_BYTES:
            return self._json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "body too large"})
        try:
            data = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
        except (UnicodeDecodeError, json.JSONDecodeError):
            return self._json(HTTPStatus.BAD_REQUEST, {"error": "body must be JSON"})
        if not isinstance(data, dict) or not isinstance(data.get("query", ""), str):
            return self._json(HTTPStatus.BAD_REQUEST, {"error": "expected {\"query\": string}"})
        self._json(HTTPStatus.OK, build_response(data.get("query", "")))
