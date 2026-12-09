"""catalog.json'un ödev kurallarına uyduğunu kontrol eder (ağ gerektirmez).

    python -m unittest discover -s tests
"""
import json
import unittest
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
KATALOG = json.loads((KOK / "catalog.json").read_text(encoding="utf-8"))
KLIPLER = KATALOG["clips"]
CEVAPLAR = [k for k in KLIPLER if not k.get("ui_only")]
ZORUNLU = ("clip_id", "source_url", "start_s", "end_s", "title", "transcript", "tags")
FALLBACK_AILESI = {"FALLBACK", "SALDIRI", "KONU_DISI", "BILGI_EKSIK"}


class KatalogKurallari(unittest.TestCase):
    def test_en_az_20_klip_ve_fallback_var(self):
        self.assertGreaterEqual(len(CEVAPLAR), 21)  # 20 klip + 1 fallback
        self.assertIn("FALLBACK", {k["clip_id"] for k in CEVAPLAR})

    def test_clip_id_benzersiz(self):
        ids = [k["clip_id"] for k in KLIPLER]
        self.assertEqual(len(ids), len(set(ids)))

    def test_zorunlu_alanlar_dolu(self):
        for k in CEVAPLAR:
            for alan in ZORUNLU:
                self.assertIn(alan, k, k["clip_id"])
                self.assertNotIn(k[alan], ("", None, []), f"{k['clip_id']}.{alan} boş")

    def test_her_klip_10_ile_60_saniye(self):
        for k in CEVAPLAR:
            sure = k["end_s"] - k["start_s"]
            self.assertTrue(10 <= sure <= 60, f"{k['clip_id']}: {sure} sn")

    def test_youtube_kliplerinde_orijinal_link_ve_tam_saniye(self):
        for k in CEVAPLAR:
            if k["source_type"] != "youtube":
                continue
            self.assertTrue(k["source_url"].startswith("https://www.youtube.com/watch?v="))
            self.assertIn(k["video_id"], k["source_url"])
            self.assertIsInstance(k["start_s"], int)  # embed ?start= tam sayı ister
            self.assertIsInstance(k["end_s"], int)

    def test_kendi_kayitlarinin_dosyasi_var(self):
        for k in KLIPLER:
            if k["source_type"] == "kendi_kaydi":
                self.assertTrue((KOK / k["dosya"]).exists(), k["dosya"])

    def test_fallback_ailesi_isaretli(self):
        for k in CEVAPLAR:
            self.assertEqual(bool(k.get("fallback")), k["clip_id"] in FALLBACK_AILESI,
                             k["clip_id"])

    def test_cogunluk_gercek_kaynak(self):
        """Ödevin özü damıtma: cevapların çoğu gerçek videolardan gelmeli."""
        yt = [k for k in CEVAPLAR if k["source_type"] == "youtube"]
        self.assertGreaterEqual(len(yt), 20)


if __name__ == "__main__":
    unittest.main()
