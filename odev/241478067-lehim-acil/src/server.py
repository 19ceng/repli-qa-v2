"""Yerel geliştirme sunucusu: index.html, teshis.html, /api/decide ve /api/diagnose (Vercel ile aynı handler'lar).

Çalıştırma: python src/server.py  ->  http://localhost:8000
"""

import sys
from http.server import ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from api.decide import handler  # noqa: E402
from api.diagnose import handler as diagnose_handler  # noqa: E402

PAGES = {"/teshis": "teshis.html", "/teshis.html": "teshis.html"}


class LocalHandler(handler):
    def do_GET(self) -> None:
        if self.path.startswith("/api/decide"):
            return super().do_GET()
        if self.path.startswith("/api/diagnose"):
            return diagnose_handler.do_GET(self)
        page = (ROOT / PAGES.get(self.path.split("?")[0], "index.html")).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.end_headers()
        self.wfile.write(page)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"Lehim Acil v2: http://localhost:{port}  ·  teşhis: http://localhost:{port}/teshis")
    ThreadingHTTPServer(("127.0.0.1", port), LocalHandler).serve_forever()
