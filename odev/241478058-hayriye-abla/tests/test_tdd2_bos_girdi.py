"""TDD davranış 2: boş / anlamsız / çok uzun girdi LLM'e HİÇ gitmeden FALLBACK'e düşer.

Önce bu test yazıldı (kırmızı), sonra kod (yeşil). Bkz. git log.
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import secici  # noqa: E402


class CagriSayaci:
    """LLM yerine geçer; çağrılırsa kaydeder ve geçerli bir klip döndürür."""
    def __init__(self):
        self.cagrilar = []

    def __call__(self, soru, secenekler):
        self.cagrilar.append(soru)
        return {"clip_id": "ISINMA", "reason": "çağrılmamalıydı"}


class BosGirdi(unittest.TestCase):
    def test_bos_ve_bosluk_llme_gitmez(self):
        for girdi in ("", "   ", "\n\t", "?!...", "😭😭😭"):
            llm = CagriSayaci()
            r = secici.sec(girdi, llm_fn=llm)
            self.assertEqual(llm.cagrilar, [], f"LLM çağrıldı: {girdi!r}")
            self.assertEqual(r["clip_id"], "FALLBACK", repr(girdi))
            self.assertEqual(r["layer"], "fallback")
            self.assertTrue(r["fallback"])

    def test_cok_uzun_girdi_llme_gitmez(self):
        llm = CagriSayaci()
        r = secici.sec("kalorifer " * 100, llm_fn=llm)  # ~1000 karakter
        self.assertEqual(llm.cagrilar, [])
        self.assertEqual(r["clip_id"], "FALLBACK")

    def test_none_girdi_cokertmez(self):
        llm = CagriSayaci()
        r = secici.sec(None, llm_fn=llm)
        self.assertEqual(r["clip_id"], "FALLBACK")
        self.assertEqual(llm.cagrilar, [])


if __name__ == "__main__":
    unittest.main()
