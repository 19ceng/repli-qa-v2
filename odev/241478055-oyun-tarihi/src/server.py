"""Yerel geliştirme sunucusu (Vercel'in yerel karşılığı): python src/server.py -> http://localhost:8000
Yalnızca index.html ve catalog.json servis edilir (.env asla). POST /api/decide Vercel fonksiyonuyla aynı kodu çağırır."""
import importlib.util
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# api/decide.py, src/decide.py ile aynı adı taşıdığı için farklı modül adıyla yüklenir.
_spec = importlib.util.spec_from_file_location("vercel_api", ROOT / "api" / "decide.py")
_api = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_api)
answer_for = _api.answer_for

STATIC = {"/": ("index.html", "text/html"), "/index.html": ("index.html", "text/html"),
          "/catalog.json": ("catalog.json", "application/json")}


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        name, ctype = STATIC.get(self.path.split("?")[0], (None, None))
        if not name:
            return self._send(404, b"not found", "text/plain")
        self._send(200, (ROOT / name).read_bytes(), ctype)

    def do_POST(self):
        if self.path != "/api/decide":
            return self._send(404, b"not found", "text/plain")
        length = min(int(self.headers.get("Content-Length") or 0), 8192)
        self._send(200, json.dumps(answer_for(self.rfile.read(length)), ensure_ascii=False).encode(), "application/json")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    port = int(os.environ.get("PORT", 8000))
    print(f"http://localhost:{port}  ·  LLM: {'Gemini ' + os.environ.get('GEMINI_MODEL', 'gemini-2.5-flash-lite') if os.environ.get('GEMINI_API_KEY') else 'kapalı (yalnızca Aşama 1)'}")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
