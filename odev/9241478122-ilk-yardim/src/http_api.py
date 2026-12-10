"""POST /api/route — Vercel fonksiyonu (api/route.py) ve yerel sunucu (src/server.py) aynı kodu kullanır."""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler

import router

MAX_BODY_BYTES = 8 * 1024


def handle_post(raw: bytes) -> tuple[int, dict]:
    """Gövdeyi çözer, kararı verir. Bozuk girdi çökme sebebi değildir: güvenli fallback döner."""
    if len(raw) > MAX_BODY_BYTES:
        return 413, {"error": "İstek gövdesi çok büyük."}
    try:
        body = json.loads(raw.decode("utf-8"))
        query = body.get("query") if isinstance(body, dict) else None
    except (UnicodeDecodeError, ValueError):
        query = None
    return 200, router.respond(query if isinstance(query, str) else "")


def send_json(h: BaseHTTPRequestHandler, status: int, payload: dict) -> None:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    h.send_response(status)
    h.send_header("Content-Type", "application/json; charset=utf-8")
    h.send_header("Cache-Control", "no-store")
    h.send_header("Content-Length", str(len(data)))
    h.end_headers()
    h.wfile.write(data)


def do_post(h: BaseHTTPRequestHandler) -> None:
    length = int(h.headers.get("Content-Length") or 0)
    if length > MAX_BODY_BYTES:
        h.rfile.read(length)
        return send_json(h, 413, {"error": "İstek gövdesi çok büyük."})
    send_json(h, *handle_post(h.rfile.read(length)))


def method_not_allowed(h: BaseHTTPRequestHandler) -> None:
    send_json(h, 405, {"error": "Yalnızca POST {\"query\": \"...\"} kabul edilir."})
