"""Hayriye Abla v2 karar motoru — cevap ÜRETMEZ, catalog.json'dan klip SEÇER.

TDD adım 1 (yeşil): LLM'in seçtiği clip_id katalogda değilse ya da LLM hata verirse
sistem çökmez, FALLBACK klibi oynar.
TDD adım 2 (yeşil): boş / anlamsız / çok uzun girdi LLM'e gitmeden FALLBACK'e düşer.
TDD adım 3 (yeşil): üretim yasağı. Çıktı yalnızca sözleşmedeki 7 alandır; LLM'in
döndürdüğü fazladan alanlar (uydurulmuş cevap metni vb.) kullanıcıya hiç ulaşmaz.
"""
import json
import re
import time
from pathlib import Path
from typing import Callable, Optional

KOK = Path(__file__).resolve().parent.parent
KATALOG_YOLU = KOK / "catalog.json"

# Çıktı sözleşmesi (SPEC §4): bu alanlar dışında hiçbir alan dönmez.
CIKTI_ALANLARI = ("clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "usage")
MAKS_GIRDI = 400          # karakter; üstü LLM'e gitmeden fallback
MAKS_GEREKCE = 160        # reason alanı kısa bir gerekçedir, cevap değildir

# llm_fn(soru, secenekler) -> {"clip_id": str, "reason": str}
LLMFn = Callable[[str, list], dict]


_TR = str.maketrans({"ç": "c", "Ç": "c", "ğ": "g", "Ğ": "g", "ı": "i", "I": "i",
                     "İ": "i", "ö": "o", "Ö": "o", "ş": "s", "Ş": "s", "ü": "u",
                     "Ü": "u", "â": "a", "Â": "a", "î": "i", "û": "u"})


def fold(metin: str) -> str:
    """'Çamaşırlarım BOYANDI!' -> 'camasirlarim boyandi' (Türkçe karaktersiz yazımı da yakalar)."""
    t = (metin or "").translate(_TR).lower()
    t = re.sub(r"[^a-z0-9<_ ]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


class Katalog:
    def __init__(self, yol: Path = KATALOG_YOLU):
        veri = json.loads(Path(yol).read_text(encoding="utf-8"))
        self.klipler = {k["clip_id"]: k for k in veri["clips"]}
        # Arayüz klipleri (bekleme döngüsü, karşılama) cevap olarak seçilemez.
        self.cevaplar = [cid for cid, k in self.klipler.items() if not k.get("ui_only")]

    def gecerli(self, clip_id) -> bool:
        return isinstance(clip_id, str) and clip_id in self.cevaplar

    def fallback_mi(self, clip_id: str) -> bool:
        return bool(self.klipler[clip_id].get("fallback"))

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


def _sonuc(kat: Katalog, clip_id: str, layer: str, reason: str, confidence: float,
           t0: float, usage: Optional[dict] = None) -> dict:
    """Sözleşmeye uygun TEK çıktı kurucusu. LLM'den gelen hiçbir alan buraya aynen geçmez."""
    if not kat.gecerli(clip_id):
        clip_id, layer, confidence = "FALLBACK", "fallback", 0.0
        reason = "Katalog dışı clip_id engellendi"
    u = usage or {}
    return {
        "clip_id": clip_id,
        "confidence": round(max(0.0, min(1.0, float(confidence))), 2),
        "reason": str(reason)[:MAKS_GEREKCE],
        "fallback": kat.fallback_mi(clip_id),
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        "usage": {
            "input_tokens": int(u.get("input_tokens", 0)),
            "output_tokens": int(u.get("output_tokens", 0)),
            "cost_usd": float(u.get("cost_usd", 0.0)),
        },
    }


def sec(soru: str, *, llm_fn: Optional[LLMFn] = None, katalog: Optional[Katalog] = None) -> dict:
    """Soruya karşılık gelen klibi SEÇER. Her durumda sözleşmeye uygun bir dict döner."""
    t0 = time.perf_counter()
    kat = katalog or katalog_yukle()
    if not fold(soru) or len(soru) > MAKS_GIRDI:  # LLM'e hiç gitmez
        return _sonuc(kat, "FALLBACK", "fallback", "Boş, anlamsız ya da çok uzun girdi", 1.0, t0)
    try:
        cevap = llm_fn(soru, kat.secenekler())
    except Exception as hata:  # zaman aşımı, ağ, bozuk JSON: sistem çökmez
        return _sonuc(kat, "FALLBACK", "fallback", f"LLM hatası: {type(hata).__name__}", 0.0, t0)
    if not isinstance(cevap, dict):
        return _sonuc(kat, "FALLBACK", "fallback", "LLM çıktısı sözlük değil", 0.0, t0)
    usage = cevap.get("usage") if isinstance(cevap.get("usage"), dict) else None
    if not kat.gecerli(cevap.get("clip_id")):
        return _sonuc(kat, "FALLBACK", "fallback", "LLM katalog dışı clip_id döndürdü", 0.0, t0, usage)
    # Yalnızca clip_id ve kısa gerekçe alınır; LLM'in yazdığı başka hiçbir şey geçmez.
    return _sonuc(kat, cevap["clip_id"], "llm", cevap.get("reason", ""), 0.75, t0, usage)
