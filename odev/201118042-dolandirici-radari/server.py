"""Yerel geliştirme sunucusu: python3 server.py  ->  http://127.0.0.1:8000

Canlıdaki Vercel yapısının aynısı: statik index.html + catalog.json, POST /api/decide.
"""
import json
import os
from http.server import ThreadingHTTPServer
from pathlib import Path

import importlib.util

ROOT = Path(__file__).resolve().parent
# api/ klasörü paket değil (Vercel her .py dosyasını ayrı fonksiyon sayar), dosyadan yüklenir.
_spec = importlib.util.spec_from_file_location("api_decide", ROOT / "api" / "decide.py")
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)
DecideHandler = _mod.handler
STATIC = {"/": ("index.html", "text/html; charset=utf-8"),
          "/index.html": ("index.html", "text/html; charset=utf-8"),
          "/catalog.json": ("catalog.json", "application/json; charset=utf-8")}


def load_env(path=ROOT / ".env"):
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())


class LocalHandler(DecideHandler):
    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path not in STATIC:
            return self._send(404, {"error": "bulunamadi"})
        name, ctype = STATIC[path]
        data = (ROOT / name).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path.split("?", 1)[0] != "/api/decide":
            return self._send(404, {"error": "bulunamadi"})
        super().do_POST()


if __name__ == "__main__":
    load_env()
    port = int(os.environ.get("PORT", "8000"))
    mode = "anahtar kelime + Gemini" if os.environ.get("GEMINI_API_KEY") else "yalnızca anahtar kelime (GEMINI_API_KEY yok)"
    print(f"Dolandırıcılık Radarı: http://127.0.0.1:{port}  [{mode}]")
    ThreadingHTTPServer(("127.0.0.1", port), LocalHandler).serve_forever()
