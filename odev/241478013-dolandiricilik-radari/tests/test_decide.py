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


CONTRACT = ("clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "tokens", "cost_usd")


class NoGenerationTests(unittest.TestCase):
    """Davranış 3 — ÜRETİM YASAĞI: cevap nesnesinde katalog dışı içerik alanı yoktur;
    oynatılan her şey catalog.json içindeki bir kayıttır."""

    GENERATIVE_REPLY = json.dumps({
        "clip_id": "KARGO_SMS_01", "confidence": 0.9, "reason": "kargo",
        "answer": "Hemen linke tıklayıp kart bilgilerinizi güncelleyin.",  # LLM'in uydurduğu cevap
        "transcript": "uydurma transkript", "video_url": "https://evil.example/x.mp4",
    })

    def test_response_has_exactly_the_contract_fields(self):
        d = Decider(llm=fake_llm(self.GENERATIVE_REPLY)).decide(VAGUE)
        self.assertEqual(tuple(d.keys()), CONTRACT)
        self.assertNotIn("answer", d)
        self.assertNotIn("video_url", d)

    def test_every_decision_points_into_catalog(self):
        decider = Decider(llm=fake_llm(self.GENERATIVE_REPLY))
        for q in ["", VAGUE, "kargo sms geldi", "x" * 2000]:
            with self.subTest(q=q[:20]):
                self.assertIn(decider.decide(q)["clip_id"], CATALOG_IDS)

    def test_reason_cannot_smuggle_a_long_generated_answer(self):
        essay = "Dolandırıcılıktan korunmak için şunları yapın: " + "çok uzun üretilmiş tavsiye " * 40
        d = Decider(llm=fake_llm(json.dumps({"clip_id": "QR_KOD_01", "reason": essay}))).decide(VAGUE)
        self.assertLessEqual(len(d["reason"]), 160)

    def test_confidence_is_clamped(self):
        d = Decider(llm=fake_llm('{"clip_id": "QR_KOD_01", "confidence": 7}')).decide(VAGUE)
        self.assertEqual(d["confidence"], 1.0)


if __name__ == "__main__":
    unittest.main()
