#!/usr/bin/env python3
"""DrawSelect yerel HTTP sunucusu ve API katmanı (Python standart kütüphanesi)."""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src import catalog, router  # noqa: E402

WEB_DIR = (PROJECT_ROOT / "web").resolve()
ALLOWED_WEB_FILES = {"index.html", "style.css", "app.js"}
MAX_BODY_BYTES = 8192


def build_health_payload() -> dict[str, Any]:
    return {"status": "ok", "project": "DrawSelect", "principle": "Decision, not Generate"}


def build_catalog_payload() -> dict[str, Any]:
    clips = catalog.get_all_clips()
    return {"count": len(clips), "clips": clips}


def handle_route_payload(raw_body: bytes) -> tuple[int, dict[str, Any]]:
    """POST /api/route gövdesini doğrular, yönlendirir ve (status, payload) döner."""
    if len(raw_body) > MAX_BODY_BYTES:
        return int(HTTPStatus.REQUEST_ENTITY_TOO_LARGE), {"error": "İstek gövdesi çok büyük."}

    try:
        body = json.loads((raw_body or b"{}").decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return int(HTTPStatus.BAD_REQUEST), {"error": "Geçersiz JSON gövdesi."}

    if not isinstance(body, dict):
        return int(HTTPStatus.BAD_REQUEST), {"error": "JSON nesnesi bekleniyor."}

    query = body.get("query", "")
    if not isinstance(query, str):
        query = ""

    cat = catalog.load_catalog()
    decision = router.route(query, catalog=cat)
    clip = catalog.get_clip(decision["clip_id"], cat) or catalog.get_clip(router.FALLBACK_CLIP_ID, cat)
    clip_payload = dict(clip) if clip else None
    if clip_payload:
        clip_payload["embed_url"] = catalog.build_embed_url(clip_payload)
    return int(HTTPStatus.OK), {"decision": decision, "clip": clip_payload}


class DrawSelectHandler(BaseHTTPRequestHandler):
    """DrawSelect karar API'si ve statik arayüz sunucusu."""

    server_version = "DrawSelectHTTP/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        if os.environ.get("DRAWSELECT_VERBOSE") == "1":
            super().log_message(format, *args)

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _serve_web_file(self, filename: str) -> None:
        if filename not in ALLOWED_WEB_FILES:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Dosya bulunamadı."})
            return
        file_path = (WEB_DIR / filename).resolve()
        if not file_path.is_file() or file_path.parent != WEB_DIR:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Dosya bulunamadı."})
            return
        ctype, _ = mimetypes.guess_type(str(file_path))
        raw = file_path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", f"{ctype or 'application/octet-stream'}; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/" or path == "/index.html":
            self._serve_web_file("index.html")
            return
        if path in ("/style.css", "/app.js"):
            self._serve_web_file(path.lstrip("/"))
            return
        if path == "/api/health":
            self._send_json(HTTPStatus.OK, build_health_payload())
            return
        if path == "/api/catalog":
            self._send_json(HTTPStatus.OK, build_catalog_payload())
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Uç nokta bulunamadı."})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path != "/api/route":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Uç nokta bulunamadı."})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Geçersiz Content-Length."})
            return

        if length < 0 or length > MAX_BODY_BYTES:
            self._send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "İstek gövdesi çok büyük."})
            return

        raw_body = self.rfile.read(length) if length > 0 else b"{}"
        status, payload = handle_route_payload(raw_body)
        self._send_json(status, payload)


def create_server(host: str = "127.0.0.1", port: int = 8000) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), DrawSelectHandler)


def main() -> None:
    parser = argparse.ArgumentParser(description="DrawSelect yerel sunucusu")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()

    srv = create_server(args.host, args.port)
    print(f"DrawSelect sunucusu çalışıyor: http://{args.host}:{args.port}")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nDrawSelect sunucusu kapatılıyor.")
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
