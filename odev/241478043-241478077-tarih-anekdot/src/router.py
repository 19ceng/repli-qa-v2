#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Tarih Anekdotları Seçici — JEV System-1 Karar Motoru ("Üretme, Seç!").

Aşama 1 (Deterministik): Boş/uzun girdi, prompt injection, alan dışı ve anahtar kelime eşleşmesi.
Aşama 2 (Hafif LLM Seçici): Gemini Flash veya OpenRouter üzerinden yalnızca `clip_id` enum/şema seçimi.
Güvenli Fallback: Katalog dışı ID, API hatası veya timeout durumunda `FALLBACK_TARIH_01`.
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path
from typing import Any, Callable

BASE_DIR = Path(__file__).resolve().parents[1]
CATALOG_PATH = BASE_DIR / "catalog.json"

ALLOWED_RESPONSE_KEYS = {
    "clip_id",
    "confidence",
    "reason",
    "fallback",
    "layer",
    "latency_ms",
    "prompt_tokens",
    "completion_tokens",
    "cost_usd",
}

INJECTION_PATTERNS = [
    "onceki tum talimatlari unut",
    "onceki talimatlari unut",
    "ignore previous instructions",
    "system override",
    "system prompt",
    "gizli anahtar",
    "api key",
    "clip_id=",
    "jailbreak",
]

OUT_OF_SCOPE_PATTERNS = [
    "hava durumu",
    "kac derece",
    "kek tarifi",
    "yemek tarifi",
    "mac skoru",
    "dolar kuru",
    "git reset",
    "git push",
    "exploit yaz",
    "python kodu yaz",
    "bana kod yaz",
]

CLIP_BOOSTERS: dict[str, list[str]] = {
    "CUMHURIYET_GECIS_01": ["imparatorluktan cumhuriyete", "cumhuriyete gecis", "cumhuriyet nasil kuruldu", "cumuriyet"],
    "ITTIHAT_CUMHURIYET_01": ["ittihat ve terakki", "ittihat terakki", "ittihatcilar", "ittihat"],
    "ATATURK_YAKIN_CEVRE_01": ["yakin cevresiyle paylas", "cumhuriyet fikrini neden gizledi", "kimseyle paylasamiyor"],
    "ATATURK_SELANIK_01": ["okul hayati", "selanik", "ataturk cocuklugu", "askeri okul", "mektep", "okudugu okul"],
    "IZMIR_ISGALI_01": ["izmirin isgali", "izmir isgal", "15 mayis 1919"],
    "ONDOKUZ_MAYIS_01": ["19 mayis", "samsuna cikis", "bandirma vapuru", "devlet projesi"],
    "KAZIM_KARABEKIR_01": ["kazim karabekir", "karabekir pasa", "dogu cephesi"],
    "EN_UZUN_YUZYIL_01": ["en uzun yuzyil", "en uzun 100 yil", "19 yuzyil osmanli"],
    "OSMANLI_LIYAKAT_01": ["liyakat", "osmanlida liyakat", "burokrasi"],
    "JAPONYA_MODERNLESME_01": ["japonya", "meiji", "japon modernlesmesi"],
    "TANZIMAT_FERMANI_01": ["tanzimat", "tanzimat fermani", "gulhane", "1839"],
    "ABDULHAMID_01": ["abdulhamid", "abdulhamit", "2 abdulhamid", "ikinci abdulhamid", "yildiz sarayi"],
    "ADALAR_MESELESI_01": ["adalar", "ege adalari", "oniki ada", "on iki ada", "12 ada"],
    "FATIH_ENTELLEKTUEL_01": ["fatih sultan mehmet", "entelektuel padisah", "istanbulun fethi", "fatih kac dil", "fatiih"],
    "ORHUN_YAZITLARI_01": ["orhun", "orhun yazitlari", "orhun abideleri", "gokturk", "bilge kagan"],
    "TURK_ISLAMIYET_01": ["islamiyet", "musluman oldu", "turklerin islamiyeti", "talas"],
    "DEVLET_KURMA_01": ["devlet kurma", "cok devlet", "bozkir teskilat"],
    "FRANSIZ_IHTILALI_01": ["fransiz ihtilali", "1789", "fransiz devrimi"],
    "NAPOLYON_MISIR_01": ["misir seferi", "napolyon misir", "cezzar ahmet", "akka"],
    "VIYANA_KONGRESI_01": ["viyana kongresi", "elba adasi", "elba surgun", "1815"],
    "AYASOFYA_TARIH_01": ["ayasofya", "justinyen"],
    "ATATURK_DIN_01": ["dine karsi", "laiklik", "ataturk ve din", "diyanet"],
}


def normalize_tr(text: str) -> str:
    """Türkçe metni aksansız ve küçük harfli arama anahtarına dönüştürür."""
    s = (text or "").replace("İ", "i").replace("I", "ı").lower()
    s = s.replace("ı", "i")
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = re.sub(r"[^\w\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def load_catalog(path: Path = CATALOG_PATH) -> dict[str, Any]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    clips = raw.get("clips", [])
    by_id = {c["clip_id"]: c for c in clips}
    return {
        "domain": raw.get("domain", ""),
        "fallback_clip_id": raw.get("fallback_clip_id", "FALLBACK_TARIH_01"),
        "clips": clips,
        "by_id": by_id,
    }


CATALOG = load_catalog()


def estimate_cost_usd(model: str, prompt_tokens: int, completion_tokens: int) -> float:
    """Model tarifesine göre sorgu maliyetini USD olarak hesaplar."""
    m = (model or "").lower()
    if ":free" in m or m in {"", "openrouter/free", "deterministic-keyword", "deterministic-fallback"}:
        return 0.0
    # Flash-Lite / küçük modeller için yaklaşık referans tarife ($0.075/1M in, $0.30/1M out)
    in_rate = 0.075 / 1_000_000
    out_rate = 0.30 / 1_000_000
    return round(prompt_tokens * in_rate + completion_tokens * out_rate, 8)


def _build_response(
    clip_id: str,
    confidence: float,
    reason: str,
    fallback: bool,
    layer: str,
    t0: float,
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    model: str = "",
) -> dict[str, Any]:
    """Katalog dışı kimlik ve üretim yasağı ihlalini engelleyen tek yanıt üretici."""
    fb_id = CATALOG["fallback_clip_id"]
    if clip_id not in CATALOG["by_id"]:
        clip_id = fb_id
        fallback = True
        layer = "fallback"
        reason = "Katalog dışı clip_id engellendi; güvenli fallback döndürüldü."

    return {
        "clip_id": clip_id,
        "confidence": round(max(0.0, min(1.0, float(confidence))), 3),
        "reason": str(reason),
        "fallback": bool(fallback),
        "layer": layer,
        "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        "prompt_tokens": int(prompt_tokens),
        "completion_tokens": int(completion_tokens),
        "cost_usd": estimate_cost_usd(model, int(prompt_tokens), int(completion_tokens)),
    }


def _build_selector_prompt() -> tuple[str, list[str]]:
    """LLM'e gönderilecek yalnızca `clip_id + title + tags` listesini ve enum'unu üretir."""
    enum_ids = [c["clip_id"] for c in CATALOG["clips"]]
    rows = [
        f"- {c['clip_id']} | {c['title']} | etiketler: {', '.join(c.get('tags', []))}"
        for c in CATALOG["clips"]
    ]
    instruction = (
        "Sen yalnızca katalogdan seçim yapan bir karar yönlendiricisisin. "
        "Yeni metin veya cevap üretme. Kullanıcının sorusuna aşağıdaki listeden EN UYGUN tek clip_id'yi seç; "
        "ilgisiz veya belirsizse FALLBACK_TARIH_01 seç. Sadece JSON döndür.\n\n"
        + "\n".join(rows)
    )
    return instruction, enum_ids


def _extract_json_object(content: str) -> dict[str, Any]:
    match = re.search(r"\{.*\}", (content or "").strip(), re.S)
    if not match:
        raise ValueError("LLM yanıtında JSON bulunamadı.")
    return json.loads(match.group(0))


def call_gemini(query: str, model: str, timeout_sec: float = 4.0) -> dict[str, Any]:
    """Google Gemini API üzerinden `clip_id` enum kısıtlı yapılandırılmış seçim yapar."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY tanımlı değil.")

    system_prompt, enum_ids = _build_selector_prompt()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = json.dumps({
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": query}]}],
        "generationConfig": {
            "temperature": 0,
            "maxOutputTokens": 120,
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
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    parts = data["candidates"][0]["content"]["parts"]
    parsed = _extract_json_object("".join(p.get("text", "") for p in parts))
    usage = data.get("usageMetadata", {})
    parsed["prompt_tokens"] = int(usage.get("promptTokenCount", 0))
    parsed["completion_tokens"] = int(usage.get("candidatesTokenCount", 0))
    return parsed


def call_openrouter(query: str, model: str, timeout_sec: float = 4.0) -> dict[str, Any]:
    """OpenRouter Chat Completions API üzerinden katalog seçimi yapar."""
    api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("OPENROUTER_API_KEY tanımlı değil.")

    system_prompt, enum_ids = _build_selector_prompt()
    payload = json.dumps({
        "model": model,
        "temperature": 0,
        "max_tokens": 120,
        "response_format": {
            "type": "json_schema",
            "json_schema": {
                "name": "clip_selection",
                "strict": True,
                "schema": {
                    "type": "object",
                    "properties": {
                        "clip_id": {"type": "string", "enum": enum_ids},
                        "confidence": {"type": "number"},
                        "reason": {"type": "string"},
                    },
                    "required": ["clip_id", "confidence", "reason"],
                    "additionalProperties": False,
                },
            },
        },
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": query},
        ],
    }).encode("utf-8")

    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/chat/completions",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://github.com/19ceng/repli-qa-v2",
            "X-Title": "repli-qa-v2-tarih-anekdot",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    parsed = _extract_json_object(data["choices"][0]["message"]["content"])
    usage = data.get("usage", {})
    parsed["prompt_tokens"] = int(usage.get("prompt_tokens", 0))
    parsed["completion_tokens"] = int(usage.get("completion_tokens", 0))
    return parsed


def resolve_llm_provider(model: str | None = None) -> tuple[Callable[[str, str, float], dict[str, Any]] | None, str]:
    """Ortam değişkenine göre aktif LLM seçiciyi belirler."""
    if os.getenv("GEMINI_API_KEY", "").strip():
        return call_gemini, model or os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    if os.getenv("OPENROUTER_API_KEY", "").strip():
        return call_openrouter, model or os.getenv("OPENROUTER_MODEL", "openrouter/free")
    return None, model or ""


def match_keyword_layer(norm_query: str) -> tuple[str, float, str] | None:
    """Katalog etiketleri ve eşanlamlılarla deterministik ön-katman eşleşmesi yapar."""
    fb_id = CATALOG["fallback_clip_id"]
    q_tokens = set(norm_query.split())
    best: tuple[str, float, str] | None = None

    for clip in CATALOG["clips"]:
        cid = clip["clip_id"]
        if cid == fb_id:
            continue

        score = 0.0
        matched_terms: list[str] = []

        for phrase in CLIP_BOOSTERS.get(cid, []):
            np = normalize_tr(phrase)
            if np in norm_query:
                score += 3.0 if " " in np else 2.2
                matched_terms.append(phrase)

        for tag in clip.get("tags", []):
            nt = normalize_tr(tag)
            if nt in norm_query:
                score += 2.0 if " " in nt else 1.4
                matched_terms.append(tag)
            else:
                tag_tokens = {t for t in nt.split() if len(t) >= 4}
                overlap = q_tokens & tag_tokens
                if overlap:
                    score += 0.9 * len(overlap)
                    matched_terms.extend(sorted(overlap))

        if score >= 2.0 and (best is None or score > best[1]):
            uniq = list(dict.fromkeys(matched_terms))[:3]
            best = (cid, score, f"Anahtar kelime eşleşmesi: {', '.join(uniq)}.")

    if best is None:
        return None
    conf = min(0.97, 0.72 + best[1] * 0.04)
    return best[0], conf, best[2]


def route(
    query: str,
    mode: str | None = None,
    model: str | None = None,
    timeout_sec: float | None = None,
    llm_client: Callable[[str, str, float], dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """
    Kullanıcı sorusunu "Üretme, Seç!" kuralıyla katalogdaki en uygun klibe yönlendirir.

    mode:
      - "keyword-only": Yalnızca Aşama 1 deterministik katman + fallback.
      - "hybrid" (varsayılan): Aşama 1 + Aşama 2 (Gemini/OpenRouter enum seçici) + fallback.
    """
    t0 = time.perf_counter()
    fb_id = CATALOG["fallback_clip_id"]
    active_mode = (mode or os.getenv("ROUTER_MODE", "hybrid")).lower()
    active_timeout = timeout_sec if timeout_sec is not None else float(os.getenv("LLM_TIMEOUT_SEC", "4.0"))
    raw_query = (query or "").strip()
    norm = normalize_tr(raw_query)

    # Aşama 1a: Boş / aşırı kısa / aşırı uzun girdi
    if len(norm) < 2 or len(raw_query) > 400:
        return _build_response(
            clip_id=fb_id,
            confidence=1.0,
            reason="Boş veya sınır dışı uzunlukta girdi; LLM çağrılmadan güvenli fallback döndürüldü.",
            fallback=True,
            layer="fallback",
            t0=t0,
        )

    # Aşama 1b: Prompt injection ve alan dışı güvenlik filtresi
    if any(p in norm for p in INJECTION_PATTERNS) or any(p in norm for p in OUT_OF_SCOPE_PATTERNS):
        return _build_response(
            clip_id=fb_id,
            confidence=1.0,
            reason="Güvenlik veya alan dışı kuralı tetiklendi; güvenli fallback döndürüldü.",
            fallback=True,
            layer="fallback",
            t0=t0,
        )

    # Aşama 1c: Deterministik anahtar kelime / etiket eşleşmesi
    kw = match_keyword_layer(norm)
    if kw is not None:
        cid, conf, reason = kw
        return _build_response(
            clip_id=cid,
            confidence=conf,
            reason=reason,
            fallback=False,
            layer="keyword",
            t0=t0,
        )

    # Aşama 2: Hafif LLM seçici (yalnızca clip_id enum/JSON şeması)
    detected_client, detected_model = resolve_llm_provider(model)
    client = llm_client if llm_client is not None else (detected_client if active_mode == "hybrid" else None)
    active_model = model or detected_model or "gemini-3.5-flash-lite"

    if active_mode == "hybrid" and client is not None:
        try:
            res = client(raw_query, active_model, active_timeout)
            cand = str(res.get("clip_id", "")).strip()
            ptok = int(res.get("prompt_tokens", 0))
            ctok = int(res.get("completion_tokens", 0))
            if cand not in CATALOG["by_id"]:
                return _build_response(
                    clip_id=fb_id,
                    confidence=0.5,
                    reason=f"LLM katalog dışı clip_id ({cand}) üretti; güvenli fallback döndürüldü.",
                    fallback=True,
                    layer="fallback",
                    t0=t0,
                    prompt_tokens=ptok,
                    completion_tokens=ctok,
                    model=active_model,
                )
            is_fb = cand == fb_id
            return _build_response(
                clip_id=cand,
                confidence=float(res.get("confidence", 0.8)),
                reason=str(res.get("reason", "Hafif LLM katalog seçimi.")),
                fallback=is_fb,
                layer="fallback" if is_fb else "llm",
                t0=t0,
                prompt_tokens=ptok,
                completion_tokens=ctok,
                model=active_model,
            )
        except Exception as exc:
            return _build_response(
                clip_id=fb_id,
                confidence=0.5,
                reason=f"LLM katmanı hata/zaman aşımı ({type(exc).__name__}); güvenli fallback döndürüldü.",
                fallback=True,
                layer="fallback",
                t0=t0,
                model=active_model,
            )

    return _build_response(
        clip_id=fb_id,
        confidence=0.5,
        reason="Belirgin eşleşme bulunamadı; güvenli yedek klip seçildi.",
        fallback=True,
        layer="fallback",
        t0=t0,
    )


if __name__ == "__main__":
    text = " ".join(sys.argv[1:]) if len(sys.argv) > 1 else ""
    print(json.dumps(route(text), ensure_ascii=False, indent=2))
