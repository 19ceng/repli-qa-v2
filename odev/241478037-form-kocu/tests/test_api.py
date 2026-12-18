"""Vercel fonksiyonunun (api/route.py) ağsız testleri."""
import os
import unittest

os.environ["FORM_KOCU_OFFLINE"] = "1"
from api.route import CATALOG, handle, rate_ok  # noqa: E402

ALANLAR = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "clip", "usage"}


class TestApi(unittest.TestCase):
    def test_cevap_sozlesme_ve_katalog_kaydi(self):
        status, body = handle("barfiks çekemiyorum", ip="t1")
        self.assertEqual(status, 200)
        self.assertEqual(set(body), ALANLAR)
        self.assertEqual(body["layer"], "keyword")
        self.assertIn(body["clip"], CATALOG)

    def test_cevrimdisi_llm_hatasi_fallback_cokmez(self):
        status, body = handle("bacağım çok ince kalıyor", ip="t2")
        self.assertEqual(status, 200)
        self.assertEqual(body["clip_id"], "FALLBACK_01")

    def test_hiz_siniri(self):
        ip = "t-rate"
        self.assertTrue(all(rate_ok(ip, now=1000.0 + i) for i in range(20)))
        self.assertFalse(rate_ok(ip, now=1030.0))
        self.assertTrue(rate_ok(ip, now=1100.0))


if __name__ == "__main__":
    unittest.main()
