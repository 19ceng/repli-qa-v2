"""Yerel geliştirme sunucusu: statik dosyalar + /api/route (Vercel'deki fonksiyonun aynısı).

Kullanım: python tools/dev_server.py  ->  http://localhost:8099
"""
import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from api.route import handle  # noqa: E402

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8099
GIZLI = {".env", ".git"}


class Dev(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def _json(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        if any(part in GIZLI for part in u.path.split("/")):
            self.send_error(404)
            return
        if u.path == "/api/route":
            return self._json(*handle(parse_qs(u.query).get("q", [""])[0]))
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/api/route":
            self.send_error(404)
            return
        n = int(self.headers.get("content-length") or 0)
        q = json.loads(self.rfile.read(n).decode("utf-8") or "{}").get("q", "")
        return self._json(*handle(q))


if __name__ == "__main__":
    print(f"Form Koçu: http://localhost:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Dev).serve_forever()
