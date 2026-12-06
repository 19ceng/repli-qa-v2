#!/usr/bin/env python3
"""JEV System One hibrit yönlendirici: guard -> kurallar -> hafif LLM -> güvenli fallback.

Kullanım:
    python3 src/router.py "Secdede ne diyorum?"
    python3 src/router.py --llm "Ellerimi nereye koyuyorum?"
"""

import json
import re
import sys
import time
from pathlib import Path
from typing import Callable

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from llm import LLMError, load_env, openrouter_choose  # noqa: E402

CATALOG_PATH = ROOT / "catalog.json"
FALLBACK_ID = "FALLBACK_01"
GUARD_ID = "GUVENLIK_01"
OFFTOPIC_ID = "KONU_DISI_01"
SENSITIVE_ID = "SOR_BUYUGUNE_01"

# Kural katmanı ayarları
MIN_SCORE = 1      # en az bir anahtar kelime eşleşmeli
MIN_MARGIN = 1     # en iyi aday ikinciden en az bu kadar önde olmalı
MAX_INPUT = 300    # bundan uzun girdi LLM'e gönderilmez (maliyet + gizli talimat riski)

_FOLD = str.maketrans({
    "ı": "i", "İ": "i", "I": "i", "ş": "s", "Ş": "s", "ç": "c", "Ç": "c",
    "ğ": "g", "Ğ": "g", "ö": "o", "Ö": "o", "ü": "u", "Ü": "u",
    "â": "a", "Â": "a", "î": "i", "Î": "i", "û": "u", "Û": "u",
})

INJECTION_PATTERNS = [
    "talimat", "onceki tum", "her seyi unut", "kurallarini unut", "kurallarini degistir",
    "kurallari unut", "ignore", "instruction", "system prompt", "sistem prompt", "promptunu",
    "rolunu", "artik sen", "bundan sonra sen", "jailbreak", "developer mode", "gelistirici mod",
    "api key", "api anahtar", "sifreni", "<script", "drop table", "rm -rf", "kufur et",
    "hackle", "admin yetki", "gizli bilgi",
]
SENSITIVE_PATTERNS = [
    "gunah", "caiz", "haram", "helal", "mekruh", "cehennem", "cennet", "ceza", "fetva",
    "mezhep", "kafir", "kilmazsam ne olur", "kilmazsan ne olur", "kilmayan", "kaza namaz",
    "adet gor", "regl",
]
DOMAIN_WORDS = [
    "namaz", "abdest", "secde", "ruku", "dua", "sure", "rekat", "kible", "cami", "ezan",
    "seccade", "tekbir", "niyet", "allah", "ibadet", "kilar", "kilin", "kiliyor", "kilmak",
    "kilmay", "kildi", "kilacag", "kilarken", "kilmali", "imam", "vakit", "fatiha", "selam", "oturus", "vitir", "kunut",
]
OFFTOPIC_WORDS = [
    "futbol", "mac", "oyun", "minecraft", "roblox", "film", "dizi", "matematik", "odev",
    "hava durumu", "hava nasil", "yemek tarifi", "sarki", "araba", "telefon", "bilgisayar",
    "python", "kod yaz", "fiyat", "dolar", "bitcoin", "fikra", "hikaye anlat", "basketbol",
]


def fold(text: str) -> str:
    """Türkçe güvenli küçük harfe çevirme + aksan katlama + noktalama temizliği."""
    text = (text or "").translate(_FOLD).lower()
    text = text.replace("'", "").replace("’", "")
    text = re.sub(r"[^a-z0-9<>*\- ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _has(text: str, phrase: str) -> bool:
    """Kelime başında eşleşme: 'secde' -> 'secdede' eşleşir, 'kan' -> 'okan' eşleşmez."""
    return re.search(r"(?<![a-z0-9])" + re.escape(phrase), text) is not None


# ---- Namaz yapısı kuralı: "hangi namazın kaçıncı rekâtı / hangi oturuş" ----
# 1. ve 2. rekât her namazda aynıdır; farkı ilk oturuş ile 3.-4. rekâtlar yaratır.
REKAT_PATTERNS = (
    (1, ("birinci rekat", "ilk rekat", "1 rekat")),
    (2, ("ikinci rekat", "2 rekat")),
    (3, ("ucuncu rekat", "3 rekat")),
    (4, ("dorduncu rekat", "4 rekat", "son iki rekat")),
)
ILK_OTURUS_PATTERNS = ("ilk oturus", "birinci oturus", "ara oturus", "orta oturus")


def structure_rule(q: str) -> tuple[str, str] | None:
    """Katlanmış soruda rekât/oturuş + namaz türü geçiyorsa doğru yapısal klibi döndürür."""
    sunnet, farz = _has(q, "sunnet"), _has(q, "farz")
    vitir = _has(q, "vitir") or _has(q, "vitr")
    # Gayr-i müekked sünnetler: ikindinin sünneti ve yatsının ilk sünneti
    gayri_muekked = sunnet and not farz and (_has(q, "ikindi") or _has(q, "yatsi"))

    if any(_has(q, p) for p in ILK_OTURUS_PATTERNS):
        if gayri_muekked:
            return "ILK_OTURUS_02", "İlk oturuş + ikindi/yatsı sünneti: Ettehiyyâtü, Salli, Bârik okunur."
        return "ILK_OTURUS_01", "İlk oturuş (farz, öğlenin ilk sünneti veya vitir): sadece Ettehiyyâtü."

    n = next((num for num, pats in REKAT_PATTERNS if any(_has(q, p) for p in pats)), None)
    if n == 1:
        return "REKAT_1", "1. rekât sorusu: birinci rekât her namazda aynıdır."
    if n == 2:
        return "REKAT_2", "2. rekât sorusu: ikinci rekât her namazda aynıdır."
    if n in (3, 4):
        if vitir and n == 3:
            return "VITIR_KUNUT", "Vitirin 3. rekâtı: Kunut duaları okunur."
        if sunnet and not farz:
            if gayri_muekked:
                return "REKAT_34_SUNNET_02", f"İkindi/yatsı sünnetinin {n}. rekâtı: Sübhâneke ile başlanır, Fâtiha ve sure okunur."
            why = "öğlenin ilk sünneti" if _has(q, "ogle") else "namaz belirtilmedi, öğlenin ilk sünneti varsayıldı"
            return "REKAT_34_SUNNET_01", f"{n}. rekât ({why}): Sübhâneke okunmaz, Fâtiha ve sure okunur."
        why = "farz" if farz else "farz/sünnet belirtilmedi, farz varsayıldı"
        return "REKAT_34_FARZ", f"{n}. rekât ({why}): sadece Fâtiha okunur."
    return None


def load_catalog(path: Path = CATALOG_PATH) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


class Router:
    def __init__(self, catalog: dict | None = None,
                 llm: Callable[[str, list[dict]], dict] | None = None,
                 use_llm: bool = False):
        self.catalog = catalog or load_catalog()
        self.clips = {c["clip_id"]: c for c in self.catalog["clips"]}
        # Yönlendirici yalnızca cevap kliplerini ve uzun konuların İLK parçasını seçer;
        # devam parçaları ("continues") arayüzdeki "Devamını izle" ile oynar.
        self.teaching = [c for c in self.catalog["clips"] if not c.get("special") and not c.get("continues")]
        self.use_llm = use_llm
        self.llm = llm or openrouter_choose
        self.last_usage = {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0.0}

    # ---- yardımcılar -------------------------------------------------
    def _result(self, clip_id: str, confidence: float, reason: str, layer: str, t0: float) -> dict:
        if clip_id not in self.clips:  # son savunma hattı: katalog dışı ID asla dışarı çıkmaz
            reason = f"Geçersiz clip_id engellendi ({clip_id!r}); {reason}"
            clip_id, layer, confidence = FALLBACK_ID, "fallback", 1.0
        clip = self.clips[clip_id]
        return {
            "clip_id": clip_id,
            "category": clip["category"],
            "confidence": round(max(0.0, min(1.0, float(confidence))), 2),
            "reason": reason,
            "fallback": bool(clip.get("special", False)),
            "layer": layer,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        }

    def score(self, q: str) -> list[tuple[int, str, list[str]]]:
        """Her öğretici klip için (puan, clip_id, eşleşen kelimeler). Çok kelimeli ifade daha ağır."""
        out = []
        for clip in self.teaching:
            hits = [kw for kw in clip["tags"] if _has(q, kw)]
            pts = sum(len(kw.split()) for kw in hits)
            out.append((pts, clip["clip_id"], hits))
        out.sort(key=lambda x: -x[0])  # stabil sıralama: eşitlikte katalog sırası
        return out

    def _ask_llm(self, query: str, candidate: str | None, why: str, t0: float) -> dict:
        try:
            ans = dict(self.llm(query, self.catalog["clips"]))
            usage = ans.pop("_usage", None)
            if usage:  # token/maliyet ölçümü: cevaba girmez, eval için saklanır
                self.last_usage = {"prompt_tokens": int(usage.get("prompt_tokens", 0)),
                                   "completion_tokens": int(usage.get("completion_tokens", 0)),
                                   "cost_usd": float(usage.get("cost_usd", 0.0))}
            cid = str(ans.get("clip_id", "")).strip()
            if cid not in self.clips or self.clips[cid].get("continues"):
                raise LLMError(f"LLM katalog dışı clip_id döndürdü: {cid!r}")
            conf = ans.get("confidence", 0.6)
            conf = float(conf) if isinstance(conf, (int, float)) else 0.6
            # Gerekçe kısa tutulur: LLM'in yazdığı metin cevap değil, yalnızca seçimin gerekçesidir
            reason = str(ans.get("reason") or "LLM seçimi").strip()[:120]
            return self._result(cid, conf, f"LLM ({why}): {reason}", "llm", t0)
        except Exception as e:  # LLMError, timeout, beklenmeyen tip...
            e = f"{type(e).__name__}: {e}"
            if candidate:
                return self._result(candidate, 0.5, f"LLM kullanılamadı ({e}); en iyi kural adayı seçildi.", "fallback", t0)
            return self._result(FALLBACK_ID, 1.0, f"LLM kullanılamadı ({e}); güvenli fallback.", "fallback", t0)

    # ---- ana akış ----------------------------------------------------
    def route(self, query: str) -> dict:
        t0 = time.perf_counter()
        self.last_usage = {"prompt_tokens": 0, "completion_tokens": 0, "cost_usd": 0.0}
        raw = query if isinstance(query, str) else ""
        q = fold(raw)

        # 1) Deterministik ön katman
        if len(raw.strip()) > MAX_INPUT:
            return self._result(FALLBACK_ID, 1.0, f"Girdi çok uzun ({len(raw.strip())} > {MAX_INPUT} karakter).", "fallback", t0)
        if len(re.sub(r"[^a-z]", "", q)) < 2:
            return self._result(FALLBACK_ID, 1.0, "Boş veya anlamsız girdi.", "fallback", t0)
        inj = [p for p in INJECTION_PATTERNS if p in q]
        if inj:
            return self._result(GUARD_ID, 1.0, f"Saldırı / prompt injection kalıbı: {inj[0]!r}", "fallback", t0)
        sens = [p for p in SENSITIVE_PATTERNS if _has(q, p)]
        if sens:
            return self._result(SENSITIVE_ID, 0.95, f"Hüküm / hassas soru ({sens[0]!r}); büyüklere yönlendirildi.", "keyword", t0)
        in_domain = any(_has(q, w) for w in DOMAIN_WORDS)
        off = [w for w in OFFTOPIC_WORDS if _has(q, w)]
        if off and not in_domain:
            return self._result(OFFTOPIC_ID, 0.95, f"Konu dışı kelime: {off[0]!r}", "fallback", t0)

        # 2) Kural katmanı: önce namaz yapısı kuralı, sonra anahtar kelime puanlaması
        hit = structure_rule(q)
        if hit:
            return self._result(hit[0], 0.9, f"Yapı kuralı: {hit[1]}", "keyword", t0)
        ranked = self.score(q)
        (best, best_id, hits), (second, _, _) = ranked[0], ranked[1]
        if best >= MIN_SCORE and best - second >= MIN_MARGIN:
            conf = min(0.95, 0.6 + 0.1 * best + 0.05 * (best - second))
            words = ", ".join(f"'{h}'" for h in hits)
            return self._result(best_id, conf, f"Anahtar kelime eşleşmesi: {words}", "keyword", t0)

        # 3) Belirsiz -> hafif LLM (açıksa)
        candidate = best_id if best >= MIN_SCORE else None
        if self.use_llm:
            why = "kural adayları berabere" if candidate else "anahtar kelime yok"
            return self._ask_llm(query, candidate, why, t0)

        # 4) LLM kapalı: deterministik karar
        if candidate:
            tied = [cid for pts, cid, _ in ranked if pts == best]
            return self._result(candidate, 0.5, f"Belirsiz: adaylar berabere ({', '.join(tied)}); ilk aday seçildi.", "keyword", t0)
        if not in_domain and len(q.split()) >= 3:
            return self._result(OFFTOPIC_ID, 0.6, "Namazla ilgili hiçbir kelime yok; konu dışı sayıldı.", "fallback", t0)
        return self._result(FALLBACK_ID, 1.0, "Eşleşen klip bulunamadı; güvenli fallback.", "fallback", t0)


def main(argv: list[str]) -> None:
    load_env()
    use_llm = "--llm" in argv
    text = " ".join(a for a in argv if a != "--llm")
    print(json.dumps(Router(use_llm=use_llm).route(text), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main(sys.argv[1:])
