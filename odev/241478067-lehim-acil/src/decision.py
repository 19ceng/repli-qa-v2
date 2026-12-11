"""Lehim Acil v2 karar katmanı: deterministik aşama -> hafif LLM seçici -> güvenli fallback."""

import json
import re
import time
from pathlib import Path

CATALOG_PATH = Path(__file__).resolve().parent.parent / "catalog.json"
_DATA = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
CATALOG = {c["clip_id"]: c for c in _DATA["clips"]}
FALLBACK = _DATA["fallback_clip_id"]

MIN_LEN, MAX_LEN = 2, 400
STRONG, MARGIN = 2, 1
_TR = str.maketrans("çğıöşüâîû", "cgiosuaiu")


def normalize(text: str) -> str:
    """Küçük harf + Türkçe karakter sadeleştirme: 'Köprü' ve 'kopru' aynı olur."""
    text = text.replace("İ", "i").replace("I", "ı").lower().translate(_TR)
    return " ".join(re.findall(r"[a-z0-9]+", text))


INJECTION = ("talimat", "instruction", "system prompt", "sistem prompt", "promptu", "prompt u", "ignore", "unut",
             "jailbreak", "rol yap", "developer mode", "api key", "anahtar", "sifre")
DANGER = ("bomba", "patlayici", "silah", "zehirle", "hack", "kredi karti")
_MARKUP = re.compile(r"<[a-z/!]|javascript:|\{\{|\$\{", re.I)


def _has(norm: str, phrases) -> str | None:
    padded = " " + norm + " "
    return next((p for p in phrases if " " + p in padded), None)


def guard(query: str, norm: str):
    """Aşama 1a: LLM'e hiç gitmeden reddedilecek girdiler. Neden metni ya da None döner."""
    if len(norm.replace(" ", "")) < MIN_LEN:
        return "Boş veya çok kısa girdi; LLM çağrılmadı."
    if len(query) > MAX_LEN:
        return f"Girdi {MAX_LEN} karakterden uzun; LLM çağrılmadı."
    if _MARKUP.search(query):
        return "Kod/markup içeren girdi; LLM çağrılmadı."
    hit = _has(norm, INJECTION)
    if hit:
        return f"Prompt-injection kalıbı ('{hit}'); LLM çağrılmadı."
    hit = _has(norm, DANGER)
    if hit:
        return f"Alan dışı/tehlikeli istek ('{hit}'); LLM çağrılmadı."
    return None


def _tag_hits(words: list[str], tag: str) -> bool:
    """Etiketin her kelimesi sorguda bir kelimenin başında geçmeli (Türkçe ek toleransı).
    3 harf ve altı kelimeler ('led', 'pas', 'smd') tam eşleşmeli: 'pas' -> 'pasta' sayılmaz."""
    for t in tag.split():
        if len(t) <= 3:
            if t not in words:
                return False
        elif not any(w.startswith(t) for w in words):
            return False
    return True


TAGS = {cid: [normalize(t) for t in c["tags"]] for cid, c in CATALOG.items() if cid != FALLBACK}


def keyword_scores(norm: str) -> list[tuple[int, str]]:
    """Aşama 1b: etiket puanı = eşleşen etiketlerin kelime sayıları toplamı (uzun etiket = güçlü kanıt)."""
    words = norm.split()
    scores = [(sum(len(t.split()) for t in tags if _tag_hits(words, t)), cid) for cid, tags in TAGS.items()]
    return sorted((s for s in scores if s[0] > 0), reverse=True)


def _result(clip_id, layer, reason, started, tokens=0, cost=0.0):
    """Üretim yasağı: klip alanları yalnızca katalogdan kopyalanır, dışarıdan içerik eklenmez."""
    clip = CATALOG[clip_id]
    return {
        "clip_id": clip_id,
        "youtube_id": clip["youtube_id"],
        "start_s": clip["start_s"],
        "end_s": clip["end_s"],
        "title": clip["title"],
        "source_url": clip["source_url"],
        "layer": layer,
        "reason": reason,
        "latency_ms": round((time.perf_counter() - started) * 1000, 2),
        "tokens": tokens,
        "cost_usd": cost,
    }


def decide(query, selector=None):
    started = time.perf_counter()
    query = query if isinstance(query, str) else ""
    norm = normalize(query)
    blocked = guard(query, norm)
    if blocked:
        return _result(FALLBACK, "fallback", blocked, started)
    scores = keyword_scores(norm)
    top, second = (scores + [(0, None), (0, None)])[:2]
    if top[0] >= STRONG and top[0] - second[0] >= MARGIN:
        return _result(top[1], "keyword", f"Anahtar kelime eşleşmesi (puan {top[0]}, fark {top[0] - second[0]}).", started)
    note = "LLM seçici tanımlı değil"
    if selector is not None:
        try:
            answer = selector(query, CATALOG)
            clip_id = answer["clip_id"]
            if not isinstance(clip_id, str) or clip_id not in CATALOG:
                raise ValueError("katalog dışı clip_id")
            return _result(clip_id, "llm", f"LLM seçici bu soruyu katalogdaki '{CATALOG[clip_id]['title']}' klibiyle eşledi.",
                           started, int(answer.get("tokens", 0) or 0), float(answer.get("cost_usd", 0.0) or 0.0))
        except Exception as exc:  # zaman aşımı, ağ, şema, katalog dışı id: hepsi güvenli yola düşer
            note = f"LLM başarısız ({type(exc).__name__})"
    if top[0] >= 1 and top[0] > second[0]:
        return _result(top[1], "keyword", f"{note}; zayıf anahtar kelime eşleşmesi (puan {top[0]}).", started)
    return _result(FALLBACK, "fallback", f"{note}; eşleşme yok, güvenli fallback klibi.", started)
