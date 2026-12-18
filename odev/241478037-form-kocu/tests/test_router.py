"""Karar motoru birim testleri (ağ yok: LLM her zaman sahte bir fonksiyonla değiştirilir)."""
import json
import unittest
from pathlib import Path

from src.form_kocu.router import FALLBACK_ID, route

FIXTURE = Path(__file__).parent / "fixtures" / "mini_catalog.json"


def load_mini():
    return json.loads(FIXTURE.read_text(encoding="utf-8"))


class SpyLLM:
    """Çağrıldığını kaydeden, istenen cevabı dönen sahte LLM seçici."""

    def __init__(self, answer=None, exc=None):
        self.calls = 0
        self.answer = answer
        self.exc = exc

    def __call__(self, query, choices):
        self.calls += 1
        if self.exc:
            raise self.exc
        return dict(self.answer)


class TestDavranis1KatalogDisiId(unittest.TestCase):
    def test_llm_katalog_disi_id_donerse_fallback(self):
        llm = SpyLLM({"clip_id": "UYDURMA_KLIP_99", "confidence": 0.99, "reason": "uydurdum"})
        out = route("bacak gününde dizim ağrıyor ne yapmalıyım", load_mini(), llm=llm)
        self.assertEqual(out["clip_id"], FALLBACK_ID)
        self.assertTrue(out["fallback"])
        self.assertEqual(out["layer"], "fallback")
        self.assertEqual(llm.calls, 1)


class TestDavranis2BosGirdi(unittest.TestCase):
    @unittest.expectedFailure  # KIRMIZI: route() boş girdiyi de LLM'e gönderiyor
    def test_bos_girdi_llme_gitmeden_fallback(self):
        for bos in ["", "   ", "\n\t", "a"]:
            llm = SpyLLM({"clip_id": "SQUAT_FORM_01", "confidence": 0.9, "reason": "x"})
            out = route(bos, load_mini(), llm=llm)
            self.assertEqual(out["clip_id"], FALLBACK_ID, repr(bos))
            self.assertEqual(out["layer"], "fallback")
            self.assertEqual(llm.calls, 0, f"boş girdi {bos!r} LLM'e gitmemeli")


if __name__ == "__main__":
    unittest.main()
