"""Hayriye Abla v2 karar motoru — cevap ÜRETMEZ, catalog.json'dan klip SEÇER.

TDD adım 1 (yeşil): LLM'in seçtiği clip_id katalogda değilse ya da LLM hata verirse
sistem çökmez, FALLBACK klibi oynar.
"""
import json
import time
from pathlib import Path
from typing import Callable, Optional

KOK = Path(__file__).resolve().parent.parent
KATALOG_YOLU = KOK / "catalog.json"

# llm_fn(soru, secenekler) -> {"clip_id": str, "reason": str}
LLMFn = Callable[[str, list], dict]


class Katalog:
    def __init__(self, yol: Path = KATALOG_YOLU):
        veri = json.loads(Path(yol).read_text(encoding="utf-8"))
        self.klipler = {k["clip_id"]: k for k in veri["clips"]}
        # Arayüz klipleri (bekleme döngüsü, karşılama) cevap olarak seçilemez.
        self.cevaplar = [cid for cid, k in self.klipler.items() if not k.get("ui_only")]

    def gecerli(self, clip_id) -> bool:
        return isinstance(clip_id, str) and clip_id in self.cevaplar

    def secenekler(self) -> list[dict]:
        """LLM'e giden TEK katalog bilgisi: clip_id + title + tags."""
        return [{"clip_id": c, "title": self.klipler[c]["title"], "tags": self.klipler[c]["tags"]}
                for c in self.cevaplar]


_KATALOG: Optional[Katalog] = None


def katalog_yukle() -> Katalog:
    global _KATALOG
    if _KATALOG is None:
        _KATALOG = Katalog()
    return _KATALOG


def _gecen_ms(t0: float) -> float:
    return round((time.perf_counter() - t0) * 1000, 1)


def sec(soru: str, *, llm_fn: Optional[LLMFn] = None, katalog: Optional[Katalog] = None) -> dict:
    t0 = time.perf_counter()
    kat = katalog or katalog_yukle()
    try:
        cevap = llm_fn(soru, kat.secenekler())
    except Exception as hata:  # zaman aşımı, ağ, bozuk JSON: sistem çökmez
        return {"clip_id": "FALLBACK", "confidence": 0.0, "reason": f"LLM hatası: {type(hata).__name__}",
                "fallback": True, "layer": "fallback", "latency_ms": _gecen_ms(t0)}
    sonuc = dict(cevap)
    if not kat.gecerli(sonuc.get("clip_id")):
        return {"clip_id": "FALLBACK", "confidence": 0.0, "reason": "LLM katalog dışı clip_id döndürdü",
                "fallback": True, "layer": "fallback", "latency_ms": _gecen_ms(t0)}
    sonuc.update(confidence=0.75, fallback=False, layer="llm", latency_ms=_gecen_ms(t0))
    return sonuc
