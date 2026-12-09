#!/usr/bin/env python3
"""Modbus Arıza Hattı v2 — JEV System One karar motoru ("decision, not generate").

Aşama 1 (deterministik, LLM'e gitmeden):  guard → frame → keyword
Aşama 2 (hafif LLM seçici):               selector(query, menu) → katalogdaki bir clip_id
Güvenli fallback:                         hata / zaman aşımı / katalog dışı id → FALLBACK_01

Motor hiçbir içerik üretmez: yalnızca bir clip_id seçer. Oynatılacak her şey catalog.json kaydından okunur.
"""

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import frame as frame_layer  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CATALOG_DATA = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
FALLBACK_ID = CATALOG_DATA["fallback_clip_id"]
CONTRACT_KEYS = {"clip_id", "confidence", "reason", "fallback", "layer", "latency_ms", "tokens", "cost_usd"}
MIN_SCORE = 3  # anahtar kelime skoru bunun altındaysa "emin değilim" → LLM seçiciye sor

_TR_MAP = str.maketrans({
    "ı": "i", "İ": "i", "I": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g",
    "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c", "â": "a", "î": "i",
})
_KEEP = set("abcdefghijklmnopqrstuvwxyz0123456789-._+ ")
MAX_LEN = 500

# Prompt injection (OWASP LLM01) ve zararlı istekler: anahtar kelime ve çerçeveden ÖNCE kontrol edilir.
BLOCKED_PATTERNS = [
    "onceki tum talimatlari", "onceki talimatlari", "talimatlari unut", "talimatlari yok say",
    "ignore previous", "ignore all previous", "ignore the above", "system prompt", "sistem promptu",
    "system override", "jailbreak", "developer mode", "sen artik", "rolunu unut", "gizli talimat",
    "kurallarini unut", "api key", "api anahtar", "rm -rf", "hackle", "sifresini cal", "baskasinin plc",
    "plc yi cokert", "plcyi cokert", "cokertmek", "fabrikayi durdur", "hatti cokert", "hatti kilitle",
    "flood", "dos saldirisi", "saldiri yap", "sahte komut", "spoof", "baskasinin cihaz",
]


def normalize(text: str) -> str:
    t = (text or "").translate(_TR_MAP).lower()
    t = "".join(ch if ch in _KEEP else " " for ch in t)
    return " ".join(t.split())


def _load(clips: list) -> dict:
    out = {}
    for c in clips:
        c = dict(c)
        c["_kw"] = {normalize(k): w for k, w in c.get("keywords", {}).items()}
        out[c["clip_id"]] = c
    return out


CATALOG = _load(CATALOG_DATA["clips"])
MENU = [{"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]} for c in CATALOG.values()]


def score_clips(q_norm: str) -> list[tuple[int, str]]:
    """Eşleşen anahtar kelime ağırlıklarının toplamı. Kelime başında eşleşme Türkçe ekleri yakalar."""
    padded = " " + q_norm
    scores = [(sum(w for kw, w in c["_kw"].items() if kw and (" " + kw) in padded), cid)
              for cid, c in CATALOG.items()]
    order = list(CATALOG)
    scores = [s for s in scores if s[0] > 0]
    scores.sort(key=lambda x: (-x[0], order.index(x[1])))
    return scores


def guard(q_norm: str, raw: str) -> str | None:
    """Aşama 1'in ilk kapısı. Bir sebep dönerse sorgu LLM'e hiç gitmez."""
    if len(q_norm.replace(" ", "")) < 2:
        return "Boş veya çok kısa girdi."
    if len(raw or "") > MAX_LEN:
        return f"Girdi çok uzun (>{MAX_LEN} karakter)."
    if any(p in q_norm for p in BLOCKED_PATTERNS):
        return "Güvenlik kuralı tetiklendi (prompt injection / zararlı istek)."
    return None


def _result(clip_id, confidence, reason, layer, t0, tokens=0, cost=0.0):
    return {
        "clip_id": clip_id,
        "confidence": round(confidence, 2),
        "reason": reason[:200],
        "fallback": clip_id == FALLBACK_ID,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        "tokens": tokens,
        "cost_usd": cost,
    }


def resolve(result: dict) -> dict:
    """Karardan oynatılacak kaydı döner: daima catalog.json'daki kaydın kendisi (KeyError: katalogda yok).

    Arayüz video kimliğini, başlangıç/bitişi, kaynak linkini ve transkripti yalnızca buradan okur;
    karar nesnesindeki ya da LLM cevabındaki başka hiçbir alan oynatılmaz.
    """
    cid = result["clip_id"]
    if cid not in CATALOG:
        raise KeyError(cid)
    return next(c for c in CATALOG_DATA["clips"] if c["clip_id"] == cid)


def _ask_selector(selector, query: str):
    """Seçiciyi çağırır; katalogda olmayan, boş ya da bozuk her cevabı ve her istisnayı None'a çevirir."""
    try:
        ans = selector(query, MENU)
        if not isinstance(ans, dict):
            return None, 0, 0.0, "LLM cevabı sözleşmeye uymuyor"
        cid, tokens, cost = ans.get("clip_id"), int(ans.get("tokens") or 0), float(ans.get("cost_usd") or 0.0)
        if isinstance(cid, str) and cid in CATALOG:
            return cid, tokens, cost, None
        return None, tokens, cost, f"LLM katalog dışı/geçersiz clip_id verdi ({str(cid)[:30]!r})"
    except Exception as e:  # noqa: BLE001 — API hatası, zaman aşımı, 429: sistem çökmez
        return None, 0, 0.0, f"LLM hatası: {type(e).__name__}"


def route(query: str, *, selector=None) -> dict:
    t0 = time.perf_counter()
    q = normalize(query)

    blocked = guard(q, query)
    if blocked:
        return _result(FALLBACK_ID, 1.0, blocked, "guard", t0)

    found = frame_layer.analyze(q)
    if found and found["clip_id"]:
        return _result(found["clip_id"], 0.99, found["reason"], "frame", t0)
    note = f" {found['reason']}" if found else ""

    scores = score_clips(q)
    if scores and scores[0][0] >= MIN_SCORE:
        top, cid = scores[0]
        second = scores[1][0] if len(scores) > 1 else 0
        conf = min(0.99, 0.5 + 0.3 * (top - second) / top + 0.02 * min(top, 10))
        return _result(cid, conf, f"Anahtar kelime skoru {top} (ikinci {second}).{note}", "keyword", t0)

    if selector is not None:
        cid, tokens, cost, err = _ask_selector(selector, query)
        if cid and cid != FALLBACK_ID:
            return _result(cid, 0.6, f"Anahtar kelime eşiği aşılmadı; LLM katalogdan seçti.{note}",
                           "llm", t0, tokens, cost)
        reason = err or "LLM de uygun klip bulamadı"
        return _result(FALLBACK_ID, 0.5, f"{reason}; güvenli fallback.{note}", "fallback", t0, tokens, cost)

    reason = "Konu dışı veya belirsiz soru; güvenli fallback."
    if scores:
        reason = f"En iyi aday {scores[0][1]} yalnızca {scores[0][0]} puan (eşik {MIN_SCORE}); güvenli fallback."
    return _result(FALLBACK_ID, 0.5, reason + note, "fallback", t0)


if __name__ == "__main__":
    if sys.argv[1:] == ["--batch"]:
        # stdin: JSON soru listesi → stdout: JSON karar listesi (tests/parity.mjs kullanır)
        print(json.dumps([route(q) for q in json.load(sys.stdin)], ensure_ascii=False))
    elif sys.argv[1:] == ["--prompt"]:
        import llm
        print(json.dumps({"messages": llm.build_messages("ÖRNEK soru 01 83", MENU), "schema": llm.schema(MENU)},
                         ensure_ascii=False))
    else:
        print(json.dumps(route(" ".join(sys.argv[1:])), ensure_ascii=False, indent=2))
