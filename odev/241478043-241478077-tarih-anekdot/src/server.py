#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Yerel geliştirme sunucusu — `index.html`, `catalog.json` ve `POST /api/route` sunar."""

from __future__ import annotations

import functools
import json
import os
import sys
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SUBMISSION_DIR = Path(__file__).resolve().parents[1]
SRC_DIR = Path(__file__).resolve().parent
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from router import CATALOG, route  # noqa: E402


def load_local_env(env_path: Path) -> None:
    """Varsa yerel .env dosyasını yükler (yalnızca geliştirme amaçlı)."""
    if not env_path.is_file():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


class LocalHandler(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/api/route":
            self._send_json(HTTPStatus.OK, {"status": "ok", "clips": len(CATALOG["clips"])})
            return
        super().do_GET()

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/api/route":
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            data = json.loads(raw.decode("utf-8"))
            res = route(query=str(data.get("query", "")), mode=data.get("mode"))
            self._send_json(HTTPStatus.OK, res)
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})


def main() -> None:
    load_local_env(SUBMISSION_DIR / ".env")
    port = int(os.getenv("PORT", "8080"))
    handler = functools.partial(LocalHandler, directory=str(SUBMISSION_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"Tarih Anekdotları Seçici hazır: http://127.0.0.1:{port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nSunucu durduruldu.")
        server.server_close()


if __name__ == "__main__":
    main()
