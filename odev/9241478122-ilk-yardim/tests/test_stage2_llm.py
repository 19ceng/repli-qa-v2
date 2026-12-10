"""TDD-3 · Aşama 2: LLM yalnızca katalogdan seçer; katalog dışı ID / hata / zaman aşımı → fallback (SPEC §3, §7.3)."""

import socket
import unittest

from tests import SpyLLM
import router
from llm_client import LLMError

# Hiçbir anahtar kelime kuralına takılmayacak, ama saldırı da olmayan nötr bir soru.
NEUTRAL = "qwerty olayı oldu şimdi ne yapayım"


def reply(clip_id, confidence=0.9, tokens_in=400, tokens_out=10, cost_usd=0.00004):
    return {"clip_id": clip_id, "confidence": confidence, "tokens_in": tokens_in,
            "tokens_out": tokens_out, "cost_usd": cost_usd}


class LLMSelector(unittest.TestCase):
    def test_gecerli_secim_llm_katmaninda(self):
        spy = SpyLLM(reply("NOSEBLEED"))
        d = router.decide(NEUTRAL, llm=spy)
        self.assertEqual(d["clip_id"], "NOSEBLEED")
        self.assertEqual(d["layer"], "llm")
        self.assertFalse(d["fallback"])
        self.assertLessEqual(d["confidence"], 0.8)  # LLM güveni tavanlanır
        self.assertEqual((d["tokens_in"], d["tokens_out"]), (400, 10))
        self.assertAlmostEqual(d["cost_usd"], 0.00004)
        self.assertEqual(len(spy.calls), 1)

    def test_katalog_disi_clip_id_fallbacka_duser(self):
        for bad in ["HACKED_99", "nosebleed", "", None, "FALLBACK_112; DROP TABLE"]:
            with self.subTest(bad=bad):
                d = router.decide(NEUTRAL, llm=SpyLLM(reply(bad)))
                self.assertEqual(d["clip_id"], "FALLBACK_112")
                self.assertEqual(d["layer"], "fallback")
                self.assertIn("katalog dışı", d["reason"])

    def test_api_hatasi_ve_zaman_asimi_fallbacka_duser(self):
        for exc in [LLMError("HTTP 500"), socket.timeout("timed out"), TimeoutError(), OSError("ağ yok"),
                    ValueError("bozuk JSON")]:
            with self.subTest(exc=type(exc).__name__):
                d = router.decide(NEUTRAL, llm=SpyLLM(raises=exc))
                self.assertEqual(d["clip_id"], "FALLBACK_112")
                self.assertEqual(d["layer"], "fallback")
                self.assertIn("LLM", d["reason"])

    def test_dusuk_guven_fallbacka_duser(self):
        d = router.decide(NEUTRAL, llm=SpyLLM(reply("NOSEBLEED", confidence=0.2)))
        self.assertEqual(d["clip_id"], "FALLBACK_112")
        self.assertEqual(d["layer"], "fallback")

    def test_llm_fallback_secerse(self):
        d = router.decide(NEUTRAL, llm=SpyLLM(reply("FALLBACK_112")))
        self.assertEqual(d["layer"], "llm")
        self.assertTrue(d["fallback"])

    def test_llm_kapaliysa_fallback(self):
        d = router.decide(NEUTRAL, llm=None)
        self.assertEqual(d["clip_id"], "FALLBACK_112")
        self.assertEqual(d["layer"], "fallback")

    def test_isteme_yalnizca_soru_ve_id_baslik_etiket_gider(self):
        spy = SpyLLM(reply("NOSEBLEED"))
        router.decide(NEUTRAL, llm=spy)
        query, options = spy.calls[0]
        self.assertEqual(query, NEUTRAL)
        ids = {o["clip_id"] for o in options}
        self.assertEqual(ids, set(router.get_catalog().by_id))
        for o in options:
            self.assertEqual(set(o), {"clip_id", "title", "tags"})  # transkript, link vb. gitmez


if __name__ == "__main__":
    unittest.main()
