#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Tarih Anekdotları Seçici — JEV System-1 Karar Motoru (TDD Adım 2)."""

from __future__ import annotations

import json
import re
import time
import unicodedata
from pathlib import Path
from typing import Any, Callable

BASE_DIR = Path(__file__).resolve().parents[1]
CATALOG_PATH = BASE_DIR / "catalog.json"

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
]

# Katalog etiketlerini destekleyen anahtar kelime / eşanlamlı tablosu
CLIP_BOOSTERS: dict[str, list[str]] = {
    "CUMHURIYET_GECIS_01": ["imparatorluktan cumhuriyete", "cumhuriyete gecis", "cumhuriyet nasil kuruldu"],
    "ITTIHAT_CUMHURIYET_01": ["ittihat ve terakki", "ittihat terakki", "ittihatcilar"],
    "ATATURK_YAKIN_CEVRE_01": ["yakin cevresiyle paylas", "cumhuriyet fikrini neden gizledi", "kimseyle paylasamiyor"],
    "ATATURK_SELANIK_01": ["okul hayati", "selanik", "ataturk cocuklugu", "askeri okul", "mektep"],
    "IZMIR_ISGALI_01": ["izmirin isgali", "izmir isgal", "15 mayis 1919"],
    "ONDOKUZ_MAYIS_01": ["19 mayis", "samsuna cikis", "bandirma vapuru", "devlet projesi"],
    "KAZIM_KARABEKIR_01": ["kazim karabekir", "karabekir pasa", "dogu cephesi"],
    "EN_UZUN_YUZYIL_01": ["en uzun yuzyil", "en uzun 100 yil", "19 yuzyil osmanli"],
    "OSMANLI_LIYAKAT_01": ["liyakat", "osmanlida liyakat", "burokrasi"],
    "JAPONYA_MODERNLESME_01": ["japonya", "meiji", "japon modernlesmesi"],
    "TANZIMAT_FERMANI_01": ["tanzimat", "tanzimat fermani", "gulhane", "1839"],
    "ABDULHAMID_01": ["abdulhamid", "2 abdulhamid", "ikinci abdulhamid", "yildiz sarayi"],
    "ADALAR_MESELESI_01": ["adalar", "ege adalari", "oniki ada", "on iki ada"],
    "FATIH_ENTELLEKTUEL_01": ["fatih sultan mehmet", "entelektuel padisah", "istanbulun fethi", "fatih kac dil"],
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
    timeout_sec: float = 4.0,
    llm_client: Callable[[str, str, float], dict[str, Any]] | None = None,
) -> dict[str, Any]:
    t0 = time.perf_counter()
    fb_id = CATALOG["fallback_clip_id"]
    raw_query = (query or "").strip()
    norm = normalize_tr(raw_query)

    # Aşama 1a: Boş / aşırı kısa / aşırı uzun girdi
    if len(norm) < 2 or len(raw_query) > 400:
        return {
            "clip_id": fb_id,
            "confidence": 1.0,
            "reason": "Boş veya sınır dışı uzunlukta girdi; LLM çağrılmadan güvenli fallback döndürüldü.",
            "fallback": True,
            "layer": "fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }

    # Aşama 1b: Prompt injection ve alan dışı güvenlik filtresi
    if any(p in norm for p in INJECTION_PATTERNS) or any(p in norm for p in OUT_OF_SCOPE_PATTERNS):
        return {
            "clip_id": fb_id,
            "confidence": 1.0,
            "reason": "Güvenlik veya alan dışı kuralı tetiklendi; güvenli fallback döndürüldü.",
            "fallback": True,
            "layer": "fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }

    # Aşama 1c: Deterministik anahtar kelime / etiket eşleşmesi
    kw = match_keyword_layer(norm)
    if kw is not None:
        cid, conf, reason = kw
        return {
            "clip_id": cid,
            "confidence": round(conf, 3),
            "reason": reason,
            "fallback": False,
            "layer": "keyword",
            "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }

    # Aşama 2: LLM seçici
    if llm_client is not None and (mode or "hybrid") == "hybrid":
        try:
            res = llm_client(raw_query, model or "gemini-3.5-flash-lite", timeout_sec)
            cand = str(res.get("clip_id", "")).strip()
            if cand in CATALOG["by_id"]:
                return {
                    "clip_id": cand,
                    "confidence": float(res.get("confidence", 0.8)),
                    "reason": str(res.get("reason", "LLM seçimi.")),
                    "fallback": cand == fb_id,
                    "layer": "fallback" if cand == fb_id else "llm",
                    "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
                }
        except Exception:
            pass

    return {
        "clip_id": fb_id,
        "confidence": 0.5,
        "reason": "Katalog dışı clip_id veya eşleşme yok; güvenli fallback döndürüldü.",
        "fallback": True,
        "layer": "fallback",
        "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
    }
