"""Karar motoru davranış testleri (TDD). Ağ ve API anahtarı GEREKMEZ; LLM sahte fonksiyonla taklit edilir.

    python -m unittest discover -s tests -v
"""

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from decide import Decider  # noqa: E402

CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
CATALOG_IDS = {c["clip_id"] for c in CATALOG["clips"]}

# Hiçbir anahtar kelimeye takılmayan ama alanla ilgili belirsiz bir soru → karar LLM'e kalır.
VAGUE = "bugün garip bir şey oldu, emin değilim"


def fake_llm(reply: str, tokens=(120, 15)):
    calls = []

    def llm(query, options):
        calls.append(query)
        return {"text": reply, "tokens_in": tokens[0], "tokens_out": tokens[1]}

    llm.calls = calls
    return llm


class OutOfCatalogFallbackTests(unittest.TestCase):
    """Davranış 1: LLM katalog dışı clip_id döndürürse güvenli fallback klibi oynar."""

    def test_unknown_clip_id_from_llm_falls_back(self):
        d = Decider(llm=fake_llm('{"clip_id": "UYDURMA_KLIP_99", "confidence": 0.99, "reason": "x"}')).decide(VAGUE)
        self.assertEqual(d["clip_id"], "FALLBACK_GENEL")
        self.assertTrue(d["fallback"])
        self.assertEqual(d["layer"], "fallback")

    def test_llm_exception_falls_back(self):
        def boom(query, options):
            raise ConnectionError("API erişilemiyor")
        d = Decider(llm=boom).decide(VAGUE)
        self.assertEqual((d["clip_id"], d["layer"]), ("FALLBACK_GENEL", "fallback"))

    def test_broken_json_falls_back(self):
        d = Decider(llm=fake_llm("Bence kargo klibini oynat!")).decide(VAGUE)
        self.assertEqual(d["clip_id"], "FALLBACK_GENEL")

    def test_valid_llm_choice_is_accepted(self):
        d = Decider(llm=fake_llm('{"clip_id": "QR_KOD_01", "confidence": 0.8, "reason": "qr"}')).decide(VAGUE)
        self.assertEqual((d["clip_id"], d["layer"], d["fallback"]), ("QR_KOD_01", "llm", False))


class EmptyInputTests(unittest.TestCase):
    """Davranış 2: boş / anlamsız kısa girdi LLM'e HİÇ gitmeden fallback'e düşer."""

    def test_empty_inputs_never_reach_llm(self):
        llm = fake_llm('{"clip_id": "QR_KOD_01"}')
        decider = Decider(llm=llm)
        for q in ["", "   ", "\n\t", "a", "??", None]:
            with self.subTest(q=q):
                d = decider.decide(q)
                self.assertEqual((d["clip_id"], d["layer"], d["fallback"]), ("FALLBACK_GENEL", "fallback", True))
        self.assertEqual(llm.calls, [], "boş girdi LLM'e gönderildi")


if __name__ == "__main__":
    unittest.main()
