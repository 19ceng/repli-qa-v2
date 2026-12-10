"""Dolandırıcılık Radarı — karar motoru (JEV System One). Cevap ÜRETMEZ, katalogdan SEÇER.

Sözleşme: SPEC.md §3.
"""

from __future__ import annotations

import json
import re
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"
GENERAL_FALLBACK = "FALLBACK_GENEL"

_TR_FOLD = str.maketrans({"ı": "i", "ğ": "g", "ü": "u", "ş": "s", "ö": "o", "ç": "c", "â": "a", "î": "i", "û": "u",
                          "’": "", "'": "", "`": ""})


def normalize(text) -> str:
    """Türkçe güvenli küçük harf + karakter katlama ('Şifremi' → 'sifremi'): Türkçe karaktersiz yazımı da yakalar."""
    text = str(text or "").replace("İ", "i").replace("I", "ı").lower().translate(_TR_FOLD)
    return re.sub(r"\s+", " ", text).strip()


class Decider:
    def __init__(self, catalog_path: Path = CATALOG_PATH, llm=None):
        data = json.loads(Path(catalog_path).read_text(encoding="utf-8"))
        self.clips = {c["clip_id"]: c for c in data["clips"]}
        self.fallback_ids = set(data["fallback_ids"])
        self.llm = llm

    def _result(self, clip_id: str, confidence: float, reason: str, layer: str, t0: float) -> dict:
        return {
            "clip_id": clip_id,
            "confidence": confidence,
            "reason": reason,
            "fallback": clip_id in self.fallback_ids,
            "layer": layer,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        }

    def _fallback(self, reason: str, t0: float) -> dict:
        return self._result(GENERAL_FALLBACK, 0.0, reason, "fallback", t0)

    def decide(self, query: str) -> dict:
        t0 = time.perf_counter()
        q = normalize(query)
        if len(re.sub(r"[^a-z0-9]", "", q)) < 3:
            return self._fallback("Ön katman: girdi boş veya çok kısa.", t0)
        try:
            out = self.llm(query, list(self.clips.values()))
        except Exception as exc:
            return self._fallback(f"LLM hatası: {type(exc).__name__}", t0)
        match = re.search(r"\{.*\}", out.get("text") or "", re.DOTALL)
        try:
            parsed = json.loads(match.group(0)) if match else {}
        except json.JSONDecodeError:
            parsed = {}
        clip_id = str(parsed.get("clip_id", ""))
        if clip_id not in self.clips:
            return self._fallback(f"LLM katalog dışı clip_id döndürdü ({clip_id!r})", t0)
        return self._result(clip_id, float(parsed.get("confidence", 0.5)), str(parsed.get("reason", "")), "llm", t0)
