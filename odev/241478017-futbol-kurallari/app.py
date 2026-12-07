#!/usr/bin/env python3
"""Yerel geliştirme sunucusu (yalnızca Python standart kütüphanesi).

Statik dosyaları (`index.html`, `web/`, `catalog.json`) ve Vercel ile birebir aynı
`/api/route` + `/api/health` uçlarını sunar.

Kullanım:
    python app.py
"""
from __future__ import annotations

import json
import os
import sys
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.config import Settings  # noqa: E402
from src.engine import decide  # noqa: E402

MAX_BODY_BYTES = 32_768
BLOCKED_NAMES = {".env", ".env.local"}


class FutbolHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs) -> None:
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _send_json(self, payload: dict, status: int = HTTPStatus.OK) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _is_forbidden_path(self) -> bool:
        clean = self.path.split("?", 1)[0].lstrip("/")
        parts = Path(clean).parts
        if any(p in BLOCKED_NAMES or (p.startswith(".env.") and p != ".env.example") for p in parts):
            return True
        if any(p.startswith(".") and p not in (".env.example",) for p in parts):
            return True
        return False

    def do_GET(self) -> None:  # noqa: N802
        route_path = self.path.split("?", 1)[0]
        if route_path == "/api/health":
            cfg = Settings.from_env()
            self._send_json({
                "status": "ok",
                "mode": "jev-system-one" if cfg.llm_enabled else "keyword-only",
                "llm_enabled": cfg.llm_enabled,
                "model": cfg.model if cfg.llm_enabled else None,
            })
            return
        if self._is_forbidden_path():
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return
        super().do_GET()

    def do_POST(self) -> None:  # noqa: N802
        if self.path.split("?", 1)[0] != "/api/route":
            self.send_error(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return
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
        self._send_json(decide(question, use_llm=False if kw_only else None))

    def log_message(self, fmt: str, *args) -> None:
        sys.stderr.write(f"[futbol-kurallari] {self.address_string()} - {fmt % args}\n")


def main() -> int:
    host = os.environ.get("HOST", "127.0.0.1")
    try:
        port = int(os.environ.get("PORT", "8000"))
    except ValueError:
        port = 8000
    cfg = Settings.from_env()
    mode = f"JEV System One ({cfg.model})" if cfg.llm_enabled else "Yalnızca Anahtar Kelime (OPENROUTER_API_KEY yok)"
    server = ThreadingHTTPServer((host, port), FutbolHandler)
    print(f"[Futbol Kuralları Klip Seçicisi] http://{host}:{port}/  | Mod: {mode}")
    print("Durdurmak için Ctrl+C.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nKapatılıyor...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
