"""TDD davranış 3 — ÜRETİM YASAĞI: cevap nesnesinde sözleşme dışı hiçbir alan yoktur;
oynatılan her şey catalog.json'daki bir kayıttır. LLM bir "cevap metni" uydursa bile
kullanıcıya ulaşamaz.

Önce bu test yazıldı (kırmızı), sonra kod (yeşil). Bkz. git log.
"""
import json
import sys
import unittest
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(KOK / "src"))
import secici  # noqa: E402

BELIRSIZ = "pazartesi sabahı ne yapsam bilemedim"  # anahtar kelimeye takılmaz, LLM katmanına gider
SOZLESME = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "usage"}
KATALOG = {k["clip_id"]: k for k in json.loads((KOK / "catalog.json").read_text(encoding="utf-8"))["clips"]}


def uretken_llm(soru, secenekler):
    """Kötü niyetli/gevezelik eden LLM: seçimin yanına kendi cevabını yazmaya çalışıyor."""
    return {"clip_id": "ISINMA",
            "reason": "petek " * 200,
            "cevap": "Peteğin havasını almak için tornavidayı alıp vidayı sola çevirin...",
            "audio_url": "https://ornek.com/uretilmis.mp3",
            "usage": {"input_tokens": 900, "output_tokens": 12, "cost_usd": 0.0003}}


def bozuk_llm(soru, secenekler):
    raise TimeoutError


class UretimYasagi(unittest.TestCase):
    def kontrol(self, r):
        self.assertEqual(set(r), SOZLESME, f"Sözleşme dışı alan: {set(r) ^ SOZLESME}")
        kayit = KATALOG[r["clip_id"]]  # oynatılacak şey katalogda olmalı
        self.assertFalse(kayit.get("ui_only"))
        self.assertTrue(kayit["source_url"])
        self.assertLessEqual(len(r["reason"]), 160)
        self.assertEqual(set(r["usage"]), {"input_tokens", "output_tokens", "cost_usd"})
        json.dumps(r, ensure_ascii=False)  # JSON'a çevrilebilir olmalı

    def test_llm_uydurdugu_cevap_metni_kullaniciya_ulasmaz(self):
        r = secici.sec(BELIRSIZ, llm_fn=uretken_llm)
        self.kontrol(r)
        self.assertNotIn("cevap", r)
        self.assertNotIn("audio_url", r)
        self.assertEqual(r["clip_id"], "ISINMA")

    def test_her_yol_ayni_sozlesmeyi_dondurur(self):
        for soru, llm in (("", uretken_llm), ("x" * 900, uretken_llm),
                          (BELIRSIZ, bozuk_llm),
                          (BELIRSIZ, uretken_llm)):
            with self.subTest(soru=soru[:20]):
                self.kontrol(secici.sec(soru, llm_fn=llm))

    def test_maliyet_bilgisi_tasinir(self):
        r = secici.sec(BELIRSIZ, llm_fn=uretken_llm)
        self.assertEqual(r["usage"]["input_tokens"], 900)
        self.assertAlmostEqual(r["usage"]["cost_usd"], 0.0003)


if __name__ == "__main__":
    unittest.main()
