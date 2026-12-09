"""Yerel geliştirme sunucusu (yalnızca standart kütüphane):

    python src/server.py        -> http://localhost:8000

Vercel'deki yapının aynısını taklit eder: / -> web/index.html, /api/sec -> karar
motoru, /catalog.json ve /klipler/... statik. .env, src/ ve tests/ dışarı verilmez.
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KOK / "api"))
import sec as api  # noqa: E402

IZINLI = ("/catalog.json", "/klipler/")


class Sunucu(SimpleHTTPRequestHandler):
    sessiz = False  # testlerde istek günlüğünü kapatmak için

    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(KOK), **k)

    def log_message(self, *a):
        if not self.sessiz:
            super().log_message(*a)

    def do_POST(self):
        if self.path == "/api/sec":
            return api.post_isle(self)
        self.send_error(404)

    def do_GET(self):
        yol = self.path.split("?")[0]
        if yol == "/api/sec":
            return api.get_isle(self)
        if yol in ("/", "/index.html"):
            self.path = "/web/index.html"
        elif not yol.startswith(IZINLI):
            return self.send_error(404)
        return super().do_GET()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"Hayriye Abla v2: http://localhost:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), Sunucu).serve_forever()
