#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Siber Acil (241478028-siber-acil) · Hafif Yerel Web Sunucusu ve /api/route Uç Noktası
- Statik arayüz dosyalarını (index.html, catalog.json, styles.css, src/*) sunar.
- POST /api/route üzerinden SiberAcilRouter çalıştırır; OPENROUTER_API_KEY yalnızca
  sunucu ortam değişkenlerinden (veya yerel .env dosyasından) okunur, istemciye asla gönderilmez.
"""

from __future__ import annotations

import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from router import SiberAcilRouter, load_catalog  # noqa: E402

CATALOG = load_catalog(ROOT_DIR / "catalog.json")
ROUTER = SiberAcilRouter(catalog=CATALOG)


class SiberAcilHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def _send_json(self, payload: dict, status: int = 200) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        if self.path == "/api/health":
            self._send_json(
                {
                    "ok": True,
                    "mode": "hybrid-server" if bool(ROUTER.api_key) else "deterministic-server",
                    "clip_count": len(CATALOG["clips"]),
                }
            )
            return
        super().do_GET()

    def do_POST(self) -> None:
        if self.path != "/api/route":
            self._send_json({"error": "Not found"}, status=404)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length < 0 or length > 32768:
            self._send_json({"error": "Payload too large"}, status=413)
            return

        body_bytes = self.rfile.read(length) if length > 0 else b"{}"
        try:
            data = json.loads(body_bytes.decode("utf-8"))
        except json.JSONDecodeError:
            data = {}

        query = data.get("query", "") if isinstance(data, dict) else ""
        decision = ROUTER.route(str(query), use_llm=True)
        self._send_json(decision, status=200)


def main() -> None:
    port = int(os.environ.get("PORT", "8000"))
    host = os.environ.get("HOST", "127.0.0.1")
    server = ThreadingHTTPServer((host, port), SiberAcilHandler)
    mode = "Hibrit (Sunucu OPENROUTER_API_KEY aktif)" if ROUTER.api_key else "Deterministik + Güvenli Fallback"
    print(f"[Siber Acil] http://{host}:{port} adresinde başlatıldı · Mod: {mode}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[Siber Acil] Sunucu kapatıldı.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
