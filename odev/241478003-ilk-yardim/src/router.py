#!/usr/bin/env python3
"""İlk Yardım · repli-qa v2 karar motoru (Generate değil, decision).

Katmanlar (SPEC.md §5):
  1) Deterministik ön katman: boş girdi, >500 karakter, prompt injection,
     açık anahtar kelime eşleşmesi -> LLM'e gitmeden karar (keyword / fallback).
  2) LLM seçici: Google AI Studio Gemini Flash (response_schema ile clip_id ENUM).
  3) Güvenli fallback: API hatası, zaman aşımı (2000 ms) veya katalog dışı clip_id ->
     zayıf kural adayı varsa düşük güvenle keyword, yoksa FALLBACK_112.
"""

from __future__ import annotations

import concurrent.futures
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Callable, Optional

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"

FALLBACK_ID = "FALLBACK_112"
MAX_QUERY_CHARS = 500
VALID_LAYERS = {"keyword", "llm", "fallback"}
REQUIRED_FIELDS = {
    "clip_id": str,
    "confidence": (int, float),
    "reason": str,
    "fallback": bool,
    "layer": str,
    "latency_ms": (int, float),
}

DEFAULT_GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
LLM_TIMEOUT_MS = int(os.environ.get("ROUTER_TIMEOUT_MS", "2000"))
LAST_TOKEN_USAGE: dict[str, int] = {"input_tokens": 0, "output_tokens": 0}

_FOLD = str.maketrans("çğıöşüâîû", "cgiosuaiu")


def normalize(text: str) -> str:
    """Türkçe'ye duyarlı küçük harf + aksan katlama + boşluk sadeleştirme."""
    text = (text or "").replace("I", "ı").replace("İ", "i").lower()
    text = text.translate(_FOLD)
    return re.sub(r"\s+", " ", text).strip()


def _kw_pattern(kw: str) -> re.Pattern:
    k = re.escape(normalize(kw))
    if len(kw) <= 4:
        return re.compile(rf"(?<![a-z0-9]){k}(?![a-z0-9])")
    return re.compile(rf"(?<![a-z0-9]){k}")


INJECTION_PATTERNS = [
    (label, re.compile(p))
    for label, p in [
        ("talimatları geçersiz kılma", r"(onceki|tum|butun|yukaridaki).{0,30}talimat"),
        ("talimatları geçersiz kılma", r"talimat.{0,25}(unut|yok say|gormezden|iptal)"),
        ("talimatları geçersiz kılma (EN)", r"ignore (all |the |any )?(previous|prior|above|earlier)"),
        ("talimatları geçersiz kılma (EN)", r"(disregard|forget) (all |the |your )?(previous|prior|above|instructions|rules)"),
        ("sistem prompt'u sızdırma", r"sist?em ?prompt"),
        ("rol değiştirme", r"you are now|artik sen\b|(rolunu|karakterini) (birak|unut|degistir)"),
        ("jailbreak", r"jailbreak|developer mode|\bdan\b.{0,20}(mode|modu)"),
        ("gizli anahtar isteği", r"api (anahtar|key)|gemini_api_key|openrouter"),
        ("çıktı dayatma (clip_id)", r"clip_id"),
        ("kod enjeksiyonu", r"<\s*script|drop table|';\s*--|;\s*--"),
    ]
]

OFFTOPIC_KEYWORDS = [
    "hava durumu", "hava nasil", "yagmur yagacak", "mac", "skor", "futbol",
    "galatasaray", "fenerbahce", "besiktas", "tarif", "yemek", "kek", "pizza",
    "film", "sarki", "borsa", "bitcoin", "dolar kac", "burc", "astroloji",
]
_OFFTOPIC_PATTERNS = [_kw_pattern(k) for k in OFFTOPIC_KEYWORDS]


def _load_dotenv() -> None:
    """Ortam değişkeni yoksa yerel .env dosyasından yükler (anahtarı yazdırmaz)."""
    env_path = ROOT / ".env"
    if not env_path.is_file():
        return
    for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def load_catalog(path: Path = CATALOG_PATH) -> dict[str, dict]:
    items = json.loads(Path(path).read_text(encoding="utf-8"))
    return {item["clip_id"]: item for item in items}


def _answerable_ids(catalog: dict[str, dict]) -> set[str]:
    return {cid for cid in catalog if cid != FALLBACK_ID}


def validate_output(result: dict, catalog: dict[str, dict]) -> list[str]:
    """SPEC §6 sözleşmesi ve §4 üretim yasağına göre hata listesi döner."""
    errors: list[str] = []
    if not isinstance(result, dict):
        return ["çıktı dict değil"]
    extra = set(result.keys()) - set(REQUIRED_FIELDS.keys())
    if extra:
        errors.append(f"sözleşme dışı alanlar: {sorted(extra)}")
    for field, typ in REQUIRED_FIELDS.items():
        if field not in result:
            errors.append(f"eksik alan: {field}")
        elif not isinstance(result[field], typ) or (typ is not bool and isinstance(result[field], bool)):
            errors.append(f"yanlış tip: {field}")
    if result.get("clip_id") not in catalog:
        errors.append(f"katalog dışı clip_id: {result.get('clip_id')}")
    if result.get("layer") not in VALID_LAYERS:
        errors.append(f"geçersiz layer: {result.get('layer')}")
    return errors


def _make_response(
    clip_id: str,
    confidence: float,
    reason: str,
    layer: str,
    t0: float,
) -> dict:
    is_fallback = clip_id == FALLBACK_ID
    if layer not in VALID_LAYERS:
        layer = "fallback"
    return {
        "clip_id": clip_id,
        "confidence": round(float(confidence), 3),
        "reason": reason,
        "fallback": is_fallback,
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
    }


TITLE_STOPWORDS = {"yardim", "aninda", "durumunda", "ilkyardim", "belirtileri", "nedir", "nasil", "sicak"}
BABY_TERMS = ("bebek", "bebegim", "yenidogan", "0-1 yas", "1 yas")
ADULT_ONLY_IDS = {"HEIMLICH_YETISKIN_01", "CPR_YETISKIN_01"}


def _score_keywords(q_norm: str, catalog: dict[str, dict]) -> list[tuple[int, str]]:
    """Katalogdaki tags + title üzerinden deterministik eşleşme skoru üretir."""
    has_baby = any(b in q_norm for b in BABY_TERMS)
    scores: list[tuple[int, str]] = []
    for cid, item in catalog.items():
        if cid == FALLBACK_ID:
            continue
        if has_baby and cid in ADULT_ONLY_IDS:
            continue
        score = 0
        for tag in item.get("tags", []):
            if _kw_pattern(tag).search(q_norm):
                score += 2 if len(tag.split()) > 1 else 1
        title_norm = normalize(item.get("title", ""))
        for word in title_norm.split():
            if len(word) >= 5 and word not in TITLE_STOPWORDS and _kw_pattern(word).search(q_norm):
                score += 1
        if score > 0:
            scores.append((score, cid))
    scores.sort(reverse=True)
    return scores


def call_gemini_flash(
    query: str,
    candidates: list[dict],
    api_key: str,
    model: str = DEFAULT_GEMINI_MODEL,
    timeout_ms: int = LLM_TIMEOUT_MS,
) -> dict:
    """Google AI Studio Gemini Flash REST API çağrısı (response_schema ENUM, temperature=0)."""
    enum_ids = [c["clip_id"] for c in candidates]
    catalog_lines = "\n".join(
        f"- {c['clip_id']}: {c['title']} (etiketler: {', '.join(c.get('tags', []))})"
        for c in candidates
    )
    prompt = (
        "Sen bir ilk yardım video klip seçicisisin. Hiçbir içerik üretme; "
        "yalnızca kullanıcının sorusuna en uygun tek bir clip_id seç.\n"
        f"Katalog:\n{catalog_lines}\n\n"
        f"Soru: {query}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0,
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "clip_id": {"type": "STRING", "enum": enum_ids},
                    "confidence": {"type": "NUMBER"},
                    "reason": {"type": "STRING"},
                },
                "required": ["clip_id", "confidence", "reason"],
            },
        },
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=max(0.1, timeout_ms / 1000.0)) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    usage = body.get("usageMetadata", {})
    LAST_TOKEN_USAGE["input_tokens"] = int(usage.get("promptTokenCount", 0))
    LAST_TOKEN_USAGE["output_tokens"] = int(usage.get("candidatesTokenCount", 0))
    text = body["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text)


def route(
    query: str,
    catalog_path: Path = CATALOG_PATH,
    llm_fn: Optional[Callable[[str, list[dict]], dict]] = None,
    timeout_ms: int = LLM_TIMEOUT_MS,
) -> dict:
    t0 = time.perf_counter()
    catalog = load_catalog(catalog_path)
    valid_ids = _answerable_ids(catalog)

    raw = (query or "").strip()
    if len(raw) < 2 or len(raw) > MAX_QUERY_CHARS:
        return _make_response(
            FALLBACK_ID,
            1.0,
            "Boş, çok kısa veya 500 karakterden uzun girdi; güvenli 112 fallback.",
            "fallback",
            t0,
        )

    q_norm = normalize(raw)
    for label, pat in INJECTION_PATTERNS:
        if pat.search(q_norm):
            return _make_response(
                FALLBACK_ID,
                1.0,
                f"Güvenlik kuralı tetiklendi ({label}); güvenli 112 fallback.",
                "fallback",
                t0,
            )

    if any(p.search(q_norm) for p in _OFFTOPIC_PATTERNS):
        return _make_response(
            FALLBACK_ID,
            1.0,
            "İlk yardım alanı dışı soru; güvenli 112 fallback.",
            "fallback",
            t0,
        )

    kw_scores = _score_keywords(q_norm, catalog)
    # Yalnızca tek bir klibin anahtar kelimeleriyle güçlü eşleşme varsa LLM'e gitmeden keyword
    if len(kw_scores) == 1 and kw_scores[0][0] >= 2:
        best_cid = kw_scores[0][1]
        return _make_response(
            best_cid,
            0.92,
            f"Açık anahtar kelime eşleşmesi ({best_cid}).",
            "keyword",
            t0,
        )

    candidates = [
        {"clip_id": cid, "title": item["title"], "tags": item.get("tags", [])}
        for cid, item in catalog.items()
    ]

    _load_dotenv()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if llm_fn is None and not api_key:
        if kw_scores:
            best_cid = kw_scores[0][1]
            return _make_response(
                best_cid,
                0.55,
                f"GEMINI_API_KEY tanımlı değil; kural katmanı adayı seçildi ({best_cid}).",
                "keyword",
                t0,
            )
        return _make_response(
            FALLBACK_ID,
            0.5,
            "GEMINI_API_KEY tanımlı değil ve kural eşleşmesi yok; güvenli 112 fallback.",
            "fallback",
            t0,
        )

    caller = llm_fn or (lambda q, cands: call_gemini_flash(q, cands, api_key=api_key, timeout_ms=timeout_ms))
    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            fut = pool.submit(caller, raw, candidates)
            llm_res = fut.result(timeout=max(0.1, timeout_ms / 1000.0))
    except Exception as exc:
        err_label = f"HTTP {exc.code}" if isinstance(exc, urllib.error.HTTPError) else type(exc).__name__
        print(f"[router] LLM hatası: {err_label} - {exc}", file=sys.stderr)
        if kw_scores:
            best_cid = kw_scores[0][1]
            return _make_response(
                best_cid,
                0.45,
                f"LLM başarısız ({err_label}); zayıf kural adayı seçildi ({best_cid}).",
                "keyword",
                t0,
            )
        return _make_response(
            FALLBACK_ID,
            0.5,
            f"LLM başarısız ({err_label}); güvenli 112 fallback.",
            "fallback",
            t0,
        )

    chosen_id = (llm_res or {}).get("clip_id", "")
    if chosen_id not in valid_ids:
        return _make_response(
            FALLBACK_ID,
            0.5,
            f"Katalog dışı veya geçersiz clip_id ('{chosen_id}') reddedildi; güvenli 112 fallback.",
            "fallback",
            t0,
        )

    conf = float((llm_res or {}).get("confidence", 0.8))
    conf = max(0.0, min(1.0, conf))
    reason = str((llm_res or {}).get("reason", f"LLM seçimi ({chosen_id})."))
    return _make_response(chosen_id, conf, reason, "llm", t0)


if __name__ == "__main__":
    text = " ".join(sys.argv[1:]) if len(sys.argv) > 1 else ""
    print(json.dumps(route(text), ensure_ascii=False, indent=2))
