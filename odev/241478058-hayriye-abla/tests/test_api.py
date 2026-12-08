"""Uç nokta testi: /api/sec yalnızca sözleşmedeki alanları döndürür; .env ve kaynak kod
dışarı verilmez. Yerel sunucu (Vercel fonksiyonuyla aynı kod) rastgele portta açılır."""
import json
import sys
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KOK / "src"))
import server  # noqa: E402

SOZLESME = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "usage"}


class Api(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server.Sunucu.sessiz = True
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), server.Sunucu)
        cls.url = f"http://127.0.0.1:{cls.srv.server_address[1]}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def post(self, govde: bytes):
        istek = urllib.request.Request(self.url + "/api/sec", data=govde,
                                       headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(istek, timeout=5) as r:
            return json.loads(r.read())

    def test_karar_sozlesmeye_uyar(self):
        r = self.post(json.dumps({"soru": "kalorifer yanmıyor"}).encode())
        self.assertEqual(set(r), SOZLESME)
        self.assertEqual((r["clip_id"], r["layer"]), ("ISINMA", "keyword"))

    def test_bozuk_govde_cokertmez(self):
        for govde in (b"", b"{bozuk", json.dumps({"soru": 42}).encode(), json.dumps([1]).encode()):
            self.assertEqual(self.post(govde)["clip_id"], "FALLBACK", govde)

    def test_gizli_dosyalar_verilmez(self):
        for yol in ("/.env", "/src/secici.py", "/tests/golden_eval.json", "/api/sec.py"):
            with self.assertRaises(urllib.error.HTTPError, msg=yol) as h:
                urllib.request.urlopen(self.url + yol, timeout=5)
            self.assertEqual(h.exception.code, 404)

    def test_sayfa_ve_katalog_acilir(self):
        for yol in ("/", "/catalog.json", "/klipler/hayriye/BEKLEME.mp4"):
            with urllib.request.urlopen(self.url + yol, timeout=5) as r:
                r.read()
                self.assertEqual(r.status, 200, yol)


if __name__ == "__main__":
    unittest.main()
