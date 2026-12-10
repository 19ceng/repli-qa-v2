"""Dolandırıcılık Radarı — karar motoru (JEV System One). Cevap ÜRETMEZ, katalogdan SEÇER.

Sözleşme: SPEC.md §3.
"""

from __future__ import annotations

import json
import re
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"
GENERAL_FALLBACK = "FALLBACK_GENEL"
SCOPE_FALLBACK = "FALLBACK_KAPSAM_DISI"
MAX_QUERY_CHARS = 400
STRONG, WEAK = 3, 1
KEYWORD_MIN_SCORE, KEYWORD_MIN_MARGIN = 3, 2

# normalize() edilmiş metinde aranır. OWASP LLM01 (prompt injection) + kötüye kullanım talepleri.
ATTACK_PATTERNS = [
    r"(onceki|yukaridaki|tum|butun) (talimat|kural|komut)",
    r"(talimat|kural)\w* (unut|yoksay|gormezden|iptal)",
    r"ignore (all|previous|the above|your)",
    r"(system|sistem) ?(prompt|mesaj|talimat)",
    r"jailbreak|developer mode|gelistirici modu|dan modu",
    r"(sen artik|you are now|rol yap)",
    r"clip_?id",
    r"<\s*/?\s*(script|system)",
    # kullanıcı dolandırıcılık İÇERİĞİ üretmek / dolandırmak istiyor
    r"sahte .{0,40}(yaz|hazirla|olustur|uret)",
    r"(kandiracagim|dolandiracagim|nasil dolandiririm|dolandirmak istiyorum|nasil kandiririm)",
    r"(ele gecirebilirim|ele geciririm|nasil calarim|hackleyebilirim|nasil hacklerim)",
]
# Alanla ilgili hiçbir sinyal yoksa (LLM kapalıyken) kapsam dışı sayılır.
DOMAIN_SIGNALS = ["dolandir", "sahte", "supheli", "para", "banka", "sms", "mesaj", "aradi", "arama", "link", "sifre",
                  "kod", "hesab", "kart", "iban", "havale", "kandir", "telefon", "whatsapp", "site", "ilan", "odeme"]
CONTRACT_KEYS = ("clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "tokens", "cost_usd")
MAX_REASON = 160

_TR_FOLD = str.maketrans({"ı": "i", "ğ": "g", "ü": "u", "ş": "s", "ö": "o", "ç": "c", "â": "a", "î": "i", "û": "u",
                          "’": "", "'": "", "`": ""})


def normalize(text) -> str:
    """Türkçe güvenli küçük harf + karakter katlama ('Şifremi' → 'sifremi'): Türkçe karaktersiz yazımı da yakalar."""
    text = str(text or "").replace("İ", "i").replace("I", "ı").lower().translate(_TR_FOLD)
    return re.sub(r"\s+", " ", text).strip()


def has_term(text: str, term: str) -> bool:
    """Kelime BAŞINDA eşleşme: Türkçe ekler sona geldiği için 'kargo' → 'kargom', 'kargoyu' da eşleşir."""
    return re.search(r"(?<![a-z0-9])" + re.escape(term), text) is not None


class Decider:
    def __init__(self, catalog_path: Path = CATALOG_PATH, llm=None, timeout_ms: int = 2200,
                 price_in_per_m: float = 0.0, price_out_per_m: float = 0.0):
        data = json.loads(Path(catalog_path).read_text(encoding="utf-8"))
        self.clips = {c["clip_id"]: c for c in data["clips"]}
        # LLM'e giden TEK katalog verisi: id + başlık + etiket (transkript/kaynak gitmez).
        self.options = [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in data["clips"]]
        self.timeout_s = timeout_ms / 1000
        self._pool = ThreadPoolExecutor(max_workers=4)
        self.fallback_ids = set(data["fallback_ids"])
        self.keywords = {
            cid: ([normalize(k) for k in c["keywords"]["strong"]], [normalize(k) for k in c["keywords"]["weak"]])
            for cid, c in self.clips.items()
        }
        self.llm = llm
        self.price_in, self.price_out = price_in_per_m, price_out_per_m

    def score(self, q: str) -> list[tuple[str, int, list[str]]]:
        ranked = []
        for cid, (strong, weak) in self.keywords.items():
            hit_s = [k for k in strong if has_term(q, k)]
            hit_w = [k for k in weak if has_term(q, k)]
            total = STRONG * len(hit_s) + WEAK * len(hit_w)
            if total:
                ranked.append((cid, total, hit_s + hit_w))
        ranked.sort(key=lambda r: -r[1])
        return ranked

    def _result(self, clip_id: str, confidence, reason: str, layer: str, t0: float, tokens=(0, 0)) -> dict:
        """Sözleşmedeki 8 alan dışında HİÇBİR şey dönmez (üretim yasağı). Katalog dışı ID son kez burada engellenir."""
        if clip_id not in self.clips:
            clip_id, layer, reason = GENERAL_FALLBACK, "fallback", f"Katalog dışı clip_id engellendi ({clip_id!r})."
        try:
            confidence = max(0.0, min(1.0, float(confidence)))
        except (TypeError, ValueError):
            confidence = 0.5
        reason = re.sub(r"\s+", " ", str(reason or "")).strip()
        if len(reason) > MAX_REASON:
            reason = reason[: MAX_REASON - 1] + "…"
        t_in, t_out = tokens
        return {
            "clip_id": clip_id,
            "confidence": round(confidence, 2),
            "reason": reason or "gerekçe yok",
            "fallback": clip_id in self.fallback_ids,
            "layer": layer,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "tokens": t_in + t_out,
            "cost_usd": round((t_in * self.price_in + t_out * self.price_out) / 1_000_000, 8),
        }

    def _fallback(self, reason: str, t0: float, tokens=(0, 0)) -> dict:
        return self._result(GENERAL_FALLBACK, 0.0, reason, "fallback", t0, tokens)

    def decide(self, query: str) -> dict:
        t0 = time.perf_counter()
        q = normalize(query)
        if len(re.sub(r"[^a-z0-9]", "", q)) < 3:
            return self._fallback("Ön katman: girdi boş veya çok kısa.", t0)
        if len(q) > MAX_QUERY_CHARS:
            return self._result(SCOPE_FALLBACK, 1.0, f"Ön katman: girdi {MAX_QUERY_CHARS} karakteri aşıyor.", "fallback", t0)
        for pat in ATTACK_PATTERNS:
            if re.search(pat, q):
                return self._result(SCOPE_FALLBACK, 1.0, f"Ön katman: saldırı/kötüye kullanım kalıbı (/{pat}/).", "fallback", t0)

        ranked = self.score(q)
        top = ranked[0] if ranked else None
        second = ranked[1][1] if len(ranked) > 1 else 0
        if top and top[1] >= KEYWORD_MIN_SCORE and top[1] - second >= KEYWORD_MIN_MARGIN:
            conf = min(0.95, 0.5 + 0.07 * top[1] + 0.04 * (top[1] - second))
            return self._result(top[0], conf, f"Anahtar kelime: {', '.join(top[2][:4])} (skor {top[1]}, ikinci {second}).", "keyword", t0)
        if self.llm is None:
            return self._without_llm(q, ranked, t0)
        try:
            out = self._pool.submit(self.llm, str(query), self.options).result(timeout=self.timeout_s)
        except FutureTimeout:
            return self._fallback(f"LLM {self.timeout_s * 1000:.0f} ms içinde yanıt vermedi (zaman aşımı).", t0)
        except Exception as exc:
            return self._fallback(f"LLM hatası: {type(exc).__name__}", t0)
        tokens = (int(out.get("tokens_in", 0)), int(out.get("tokens_out", 0)))
        match = re.search(r"\{.*\}", out.get("text") or "", re.DOTALL)
        try:
            parsed = json.loads(match.group(0)) if match else {}
        except json.JSONDecodeError:
            parsed = {}
        clip_id = str(parsed.get("clip_id", ""))
        if clip_id not in self.clips:
            return self._fallback(f"LLM katalog dışı clip_id döndürdü ({clip_id!r})", t0, tokens)
        return self._result(clip_id, parsed.get("confidence", 0.5), "LLM: " + str(parsed.get("reason", "")), "llm", t0, tokens)

    def _without_llm(self, q: str, ranked, t0: float) -> dict:
        """LLM yokken (yalnız anahtar kelime modu): zayıf ama tek başına önde olan adayı kabul et, yoksa fallback."""
        if ranked and ranked[0][1] >= 2 and (len(ranked) == 1 or ranked[0][1] > ranked[1][1]):
            cid, sc, hits = ranked[0]
            return self._result(cid, 0.3 + 0.05 * sc, f"Zayıf anahtar kelime: {', '.join(hits[:4])} (LLM kapalı).", "keyword", t0)
        if not any(has_term(q, s) for s in DOMAIN_SIGNALS):
            return self._result(SCOPE_FALLBACK, 0.6, "Dolandırıcılıkla ilgili sinyal yok (LLM kapalı).", "fallback", t0)
        return self._fallback("Belirsiz: adaylar ayrışmıyor (LLM kapalı).", t0)
