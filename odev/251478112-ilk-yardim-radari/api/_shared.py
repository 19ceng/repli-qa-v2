"""Glue between Vercel's Python runtime and src.app (one App per warm instance)."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from src.app import App  # noqa: E402

APP = App.from_env()


def send(handler, status: int, body: dict) -> None:
    data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(data)))
    handler.end_headers()
    handler.wfile.write(data)


def client_ip(handler) -> str:
    forwarded = handler.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or handler.client_address[0]
