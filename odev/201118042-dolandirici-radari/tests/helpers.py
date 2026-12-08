"""Testler için ortak yardımcılar: sahte LLM (ağ yok) ve katalog."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
CLIP_IDS = {c["clip_id"] for c in CATALOG["clips"]}
FALLBACK = CATALOG["fallback_clip_id"]


class FakeLLM:
    """Gerçek modelin yerine geçer. Çağrıları kaydeder; verilen cevabı ya da hatayı döndürür."""

    def __init__(self, answer=None, error=None):
        self.answer = answer
        self.error = error
        self.calls = []

    def __call__(self, query, choices):
        self.calls.append((query, choices))
        if self.error is not None:
            raise self.error
        return dict(self.answer)
