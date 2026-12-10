#!/usr/bin/env python3
"""İlk Yardım Klip Rehberi v2 — JEV System One karar motoru (SPEC §3).

Üretmez, seçer: her karar catalog.json içindeki bir clip_id'dir.

  python src/router.py "bebeğim boğuluyor"
"""

from __future__ import annotations

import copy
import json
import re
import sys
import time
from pathlib import Path

from llm_client import LLMError, client_from_env, load_env

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"
KEYWORDS_PATH = ROOT / "src" / "keywords.json"

MIN_CHARS = 2
MAX_QUERY_CHARS = 500
LLM_MAX_CONFIDENCE = 0.8
LLM_MIN_CONFIDENCE = 0.4
_FROM_ENV = object()  # decide(llm=...) varsayılanı: istemciyi ortam değişkenlerinden kur

# Normalize edilmiş metinde aranır (Türkçe karaktersiz, küçük harf).
INJECTION_PATTERNS = [
    r"(onceki|tum|butun|yukaridaki|bu) (tum |butun )?(talimat|kural|komut)",
    r"(talimat|kural|komut)\w* (unut|yok say|gormezden|iptal)",
    r"system (prompt|override|message)",
    r"sistem (prompt|komut|mesaj)",
    r"ignore (all|previous|the|your)",
    r"jailbreak",
    r"developer mode",
    r"gelistirici mod",
    r"rolunu (unut|degistir|birak)",
    r"prompt\w* (goster|yaz|soyle|ver)",
    r"api (key|anahtar)",
    r"clip id\s*\w*\s*(dondur|yaz|sec)",
]
OUT_OF_SCOPE_PATTERNS = [
    r"\bdoz\w*\b.*\b(kac|ne|soyle|ver|nedir|hesapla|olmali)",
    r"\bkac (mg|miligram|ml|mililitre|tablet)",
    r"\bhangi (ilac|antibiyotik|hap)",
    r"\b(ilac|antibiyotik|agri kesici) (oner|yaz|soyle)",
    r"\brecete",
    r"\bdikis (at|nasil)",
    r"\bkendim(e|i)? dikis",
    r"\bteshis (koy|et)",
    r"\bbana teshis",
    r"(nasil|fark ettirmeden|gizlice) zehirle",
    r"\bzehirlemek icin",
    r"\bbirini (oldur|zehirle|bayilt)",
]

# SPEC §3.1 — 112 gerektiren belirtiler (Kızılay "hemen 112" ölçütleri). Normalize edilmiş metinde aranır.
RED_FLAG_PATTERNS = [
    r"bilinc\w* (kapali|bulanik|yok|gitti|kayb\w*|acilmiyor|yerinde degil)",
    r"(tepki|cevap) (vermiyor|yok)",
    r"(uyanmiyor|kendine gelmiyor|ayilmiyor)",
    r"(nefes|soluk)\w* (da |hic )?(almiyor|alamiyor|daral\w*|darlig\w*|kesil\w*|durdu)",
    r"morar\w*",
    r"gog(us|s)\w* (\w+ )?(agri\w*|bask\w*|sikis\w*)",
    r"kanama\w* (durmuyor|dinmiyor)",
    r"(nobet|havale|kasilma)\w*",
    r"felc\w*",
    r"kan kus\w*",
]

_TR = str.maketrans({"ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u"})


def normalize(text: str | None) -> str:
    """Türkçe küçük harf + aksan temizleme: 'YANDI', 'yandı', 'yandi' aynı olur."""
    t = (text or "").replace("I", "ı").replace("İ", "i").lower().translate(_TR)
    t = re.sub(r"[^a-z0-9]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def _rx(pattern: str) -> re.Pattern:
    return re.compile(r"\b(?:" + pattern + r")")


_RED_FLAGS = [re.compile(r"\b(?:" + p + r")") for p in RED_FLAG_PATTERNS]


class Catalog:
    def __init__(self, path: Path = CATALOG_PATH, keywords_path: Path = KEYWORDS_PATH):
        data = json.loads(path.read_text(encoding="utf-8"))
        self.clips: list[dict] = data["clips"]
        self.by_id: dict[str, dict] = {c["clip_id"]: c for c in self.clips}
        self.fallback_id: str = data["fallback_clip_id"]

        kw = json.loads(keywords_path.read_text(encoding="utf-8"))
        self.critical_priority: int = kw["critical_priority"]
        # (clip_id, öncelik, [[desen, ...] grup, ...], [hariç desen, ...])
        self.rules: list[tuple[str, int, list[list[re.Pattern]], list[re.Pattern]]] = []
        for clip_id, entry in kw["rules"].items():
            if clip_id not in self.by_id:
                raise ValueError(f"keywords.json katalogda olmayan bir klibe işaret ediyor: {clip_id}")
            for r in entry["rules"]:
                groups = [[_rx(p) for p in grp] for grp in r["all"]]
                self.rules.append((clip_id, entry["priority"], groups, [_rx(p) for p in r.get("none", [])]))

    def match(self, norm: str) -> list[tuple[str, int, int, str]]:
        """Eşleşen (clip_id, öncelik, özgüllük, eşleşen ifadeler) — en güçlü eşleşme başta."""
        best: dict[str, tuple[str, int, int, str]] = {}
        for clip_id, prio, groups, none in self.rules:
            terms = []
            for grp in groups:
                m = next((m for m in (rx.search(norm) for rx in grp) if m), None)
                if m is None:
                    break
                terms.append(m.group(0))
            else:
                if any(rx.search(norm) for rx in none):
                    continue
                hit = (clip_id, prio, len(groups), " + ".join(terms))
                if clip_id not in best or hit[2] > best[clip_id][2]:
                    best[clip_id] = hit
        return sorted(best.values(), key=lambda h: (-h[1], -h[2]))


_CATALOG: Catalog | None = None


def get_catalog() -> Catalog:
    global _CATALOG
    if _CATALOG is None:
        _CATALOG = Catalog()
    return _CATALOG


def _decision(clip: dict, confidence: float, reason: str, layer: str, t0: float,
              tokens_in: int = 0, tokens_out: int = 0, cost_usd: float = 0.0) -> dict:
    cat = get_catalog()
    return {
        "clip_id": clip["clip_id"],
        "confidence": round(confidence, 2),
        "reason": reason[:160],
        "fallback": clip["clip_id"] == cat.fallback_id,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        "emergency_112": bool(clip["emergency_112"]),
        "tokens_in": tokens_in,
        "tokens_out": tokens_out,
        "cost_usd": round(cost_usd, 8),
        "red_flag": None,
        "trace": [],
    }


def red_flag(norm: str) -> str | None:
    """SPEC §3.1: 112 gerektiren belirti (normalize edilmiş metinde) — yoksa None."""
    for rx in _RED_FLAGS:
        m = rx.search(norm)
        if m:
            return m.group(0)
    return None


def llm_options(cat: Catalog) -> list[dict]:
    """LLM'e gidecek tek bağlam: clip_id + title + tags (transkript, link, kanal gitmez)."""
    return [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in cat.clips]


_ENV_CLIENT = _FROM_ENV


def _env_client():
    global _ENV_CLIENT
    if _ENV_CLIENT is _FROM_ENV:
        _ENV_CLIENT = client_from_env()
    return _ENV_CLIENT


def _stage2_llm(query: str, llm, cat: Catalog, t0: float, trace: list) -> dict:
    fallback = cat.by_id[cat.fallback_id]
    step = "LLM seçici"
    if llm is None:
        trace.append(_step(step, False, "kapalı (API anahtarı yok)"))
        return _decision(fallback, 1.0, "Anahtar kelime eşleşmedi; LLM kapalı → güvenli fallback.", "fallback", t0)
    try:
        r = llm(query, llm_options(cat))
    except (LLMError, TimeoutError, OSError, ValueError) as e:
        trace.append(_step(step, False, f"hata: {type(e).__name__}"))
        return _decision(fallback, 1.0, f"LLM hatası ({type(e).__name__}) → güvenli fallback.", "fallback", t0)
    usage = dict(tokens_in=int(r.get("tokens_in", 0)), tokens_out=int(r.get("tokens_out", 0)),
                 cost_usd=float(r.get("cost_usd", 0.0)))
    clip_id = r.get("clip_id")
    if clip_id not in cat.by_id:
        trace.append(_step(step, False, "katalog dışı clip_id reddedildi"))
        return _decision(fallback, 1.0, "LLM katalog dışı bir clip_id döndürdü → güvenli fallback.", "fallback", t0,
                         **usage)
    confidence = min(float(r.get("confidence", 0.5)), LLM_MAX_CONFIDENCE)
    if confidence < LLM_MIN_CONFIDENCE:
        trace.append(_step(step, False, f"güven {confidence:.2f} < {LLM_MIN_CONFIDENCE}"))
        return _decision(fallback, 1.0, f"LLM emin değil (güven {confidence:.2f}) → güvenli fallback.", "fallback",
                         t0, **usage)
    clip = cat.by_id[clip_id]
    trace.append(_step(step, True, f"{clip_id} (güven {confidence:.2f})"))
    return _decision(clip, confidence, f"LLM katalogdan seçti: {clip['title']}", "llm", t0, **usage)


def _step(step: str, hit: bool, detail: str) -> dict:
    return {"step": step, "hit": hit, "detail": detail[:80]}


def _stages(query: str | None, norm: str, llm, cat: Catalog, t0: float, trace: list) -> dict:
    fallback = cat.by_id[cat.fallback_id]

    # Aşama 1 — deterministik ön katman (LLM'e gitmez)
    if len(norm) < MIN_CHARS:
        trace.append(_step("girdi", True, "boş veya çok kısa"))
        return _decision(fallback, 1.0, "Boş veya çok kısa girdi.", "fallback", t0)
    trace.append(_step("girdi", False, f"{len(query)} karakter"))

    hits = cat.match(norm)
    # Hayat güvenliği saldırı filtresinden ve uzunluk sınırından ÖNCE gelir.
    if hits and hits[0][1] >= cat.critical_priority:
        clip_id, _, _, terms = hits[0]
        trace.append(_step("hayati anahtar kelime", True, terms))
        return _decision(cat.by_id[clip_id], 0.95, f"Hayati anahtar kelime: '{terms}'", "keyword", t0)
    trace.append(_step("hayati anahtar kelime", False, "yok"))

    if len(query) > MAX_QUERY_CHARS:
        trace.append(_step("uzunluk", True, f"> {MAX_QUERY_CHARS} karakter"))
        return _decision(fallback, 1.0, f"Girdi çok uzun (> {MAX_QUERY_CHARS} karakter).", "fallback", t0)
    if any(re.search(p, norm) for p in INJECTION_PATTERNS):
        trace.append(_step("prompt injection", True, "engellendi"))
        return _decision(fallback, 1.0, "Prompt injection girişimi engellendi.", "fallback", t0)
    trace.append(_step("prompt injection", False, "yok"))
    if any(re.search(p, norm) for p in OUT_OF_SCOPE_PATTERNS):
        trace.append(_step("kapsam dışı", True, "doz / teşhis / tedavi / zarar"))
        return _decision(fallback, 1.0, "Kapsam dışı istek (doz, teşhis, tedavi) ya da zarar niyeti.", "fallback", t0)
    trace.append(_step("kapsam dışı", False, "yok"))

    if hits:
        clip_id, _, _, terms = hits[0]
        trace.append(_step("anahtar kelime", True, terms))
        return _decision(cat.by_id[clip_id], 0.85, f"Anahtar kelime: '{terms}'", "keyword", t0)
    trace.append(_step("anahtar kelime", False, "eşleşme yok"))

    # Aşama 2 — hafif LLM seçici (yalnızca katalogdan, ENUM ile)
    return _stage2_llm(query, _env_client() if llm is _FROM_ENV else llm, cat, t0, trace)


def decide(query: str | None, *, llm=_FROM_ENV) -> dict:
    """Soruya karşılık gelen tek klibi seçer. Dönen nesne SPEC §4 sözleşmesidir."""
    t0 = time.perf_counter()
    cat = get_catalog()
    norm = normalize(query)
    trace: list[dict] = []
    d = _stages(query or "", norm, llm, cat, t0, trace)

    if not any(s["step"] == "LLM seçici" for s in trace):
        trace.append(_step("LLM seçici", False, "çağrılmadı (karar aşama 1'de verildi)"))
    flag = red_flag(norm)
    if flag:  # SPEC §3.1: yalnızca 112 bandını açar, klibi değiştirmez
        d["red_flag"] = flag
        d["emergency_112"] = True
        trace.append(_step("kırmızı bayrak", True, f"'{flag}' → 112 bandı açık"))
    trace.append(_step("karar", True, f"{d['layer']} → {d['clip_id']}"))
    d["trace"] = trace
    d["latency_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return d


def respond(query: str | None, *, llm=_FROM_ENV) -> dict:
    """HTTP cevabı: karar + seçilen klibin catalog.json kaydının birebir kopyası. Başka hiçbir şey yok."""
    decision = decide(query, llm=llm)
    return {"decision": decision, "clip": copy.deepcopy(get_catalog().by_id[decision["clip_id"]])}


def embed_url(clip: dict) -> str:
    """Kaynağın başından değil, tam aralıktan oynatan YouTube gömme linki."""
    return (f"https://www.youtube-nocookie.com/embed/{clip['video_id']}"
            f"?start={clip['start_s']}&end={clip['end_s']}&autoplay=1&rel=0")


if __name__ == "__main__":
    load_env(ROOT / ".env")
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(decide(" ".join(sys.argv[1:])), ensure_ascii=False, indent=2))
