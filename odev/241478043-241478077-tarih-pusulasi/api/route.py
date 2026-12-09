#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vercel Python Serverless Function (`POST /api/route`) — API anahtarı sunucuda kalır."""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from router import CATALOG, route  # noqa: E402


class handler(BaseHTTPRequestHandler):  # noqa: N801 (Vercel expects lowercase `handler`)
    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        self._send_json(
            200,
            {
                "status": "ok",
                "domain": CATALOG["domain"],
                "clips": len(CATALOG["clips"]),
            },
        )

    def do_POST(self) -> None:  # noqa: N802
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            data = json.loads(raw.decode("utf-8"))
            query = str(data.get("query", ""))
            mode = data.get("mode")
            result = route(query=query, mode=mode)
            self._send_json(200, result)
        except Exception as exc:
            self._send_json(400, {"error": str(exc)})
