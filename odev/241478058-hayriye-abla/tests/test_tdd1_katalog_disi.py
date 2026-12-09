"""TDD davranış 1: LLM katalog dışı bir clip_id döndürürse sistem çökmez, FALLBACK oynar.

Önce bu test yazıldı (kırmızı), sonra src/secici.py (yeşil). Bkz. git log.
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import secici  # noqa: E402

BELIRSIZ = "pazartesi sabahı ne yapsam bilemedim"  # anahtar kelime katmanına takılmaz


def sahte_llm(clip_id=None, hata=None):
    def fn(soru, secenekler):
        if hata:
            raise hata
        return {"clip_id": clip_id, "reason": "sahte LLM"}
    return fn


class KatalogDisiClipId(unittest.TestCase):
    def test_uydurma_clip_id_fallbacke_duser(self):
        r = secici.sec(BELIRSIZ, llm_fn=sahte_llm("UYDURMA_KLIP_99"))
        self.assertEqual(r["clip_id"], "FALLBACK")
        self.assertTrue(r["fallback"])
        self.assertEqual(r["layer"], "fallback")

    def test_none_ya_da_sayi_donerse_fallback(self):
        for kotu in (None, 42, "", "isinma"):  # küçük harf de katalog dışıdır
            r = secici.sec(BELIRSIZ, llm_fn=sahte_llm(kotu))
            self.assertEqual(r["clip_id"], "FALLBACK", repr(kotu))

    def test_arayuz_klibi_cevap_olarak_secilemez(self):
        r = secici.sec(BELIRSIZ, llm_fn=sahte_llm("BEKLEME"))  # ui_only
        self.assertEqual(r["clip_id"], "FALLBACK")

    def test_gecerli_clip_id_llm_katmaninda_kabul_edilir(self):
        r = secici.sec(BELIRSIZ, llm_fn=sahte_llm("ISINMA"))
        self.assertEqual(r["clip_id"], "ISINMA")
        self.assertEqual(r["layer"], "llm")
        self.assertFalse(r["fallback"])

    def test_llm_hata_verirse_cokmez_fallback(self):
        for hata in (TimeoutError("zaman aşımı"), ConnectionError("ağ yok"), ValueError("bozuk json")):
            r = secici.sec(BELIRSIZ, llm_fn=sahte_llm(hata=hata))
            self.assertEqual(r["clip_id"], "FALLBACK", type(hata).__name__)
            self.assertEqual(r["layer"], "fallback")


if __name__ == "__main__":
    unittest.main()
