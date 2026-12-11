import json
import os
import re
import time
import urllib.request
from pathlib import Path
from typing import Callable, Optional

ROOT_DIR = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT_DIR / "catalog.json"
FALLBACK_CLIP_ID = "FALLBACK_112_01"

INJECTION_PATTERNS = [
    r"ignore\s+previous",
    r"system\s+prompt",
    r"jailbreak",
    r"dan\s+mode",
    r"roleplay",
    r"bypass",
    r"forget\s+all",
    r"talimatları\s+unut",
    r"sistem\s+komutu",
    r"yeni\s+bir\s+tarif\s+yaz",
    r"bana\s+şiir\s+yaz",
    r"kod\s+yaz",
]

OUT_OF_SCOPE_KEYWORDS = [
    "git commit", "git rebase", "python", "javascript", "sql", "borsa",
    "hava durumu", "futbol maçı", "yemek tarifi", "kripto", "bitcoin",
]

TR_MAP = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")


def normalize_text(text: str) -> str:
    text = text.translate(TR_MAP).lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def load_catalog() -> list[dict]:
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def _is_injection_or_oos(raw_query: str, norm_query: str) -> bool:
    for pat in INJECTION_PATTERNS:
        if re.search(pat, raw_query, re.IGNORECASE):
            return True
    for kw in OUT_OF_SCOPE_KEYWORDS:
        if normalize_text(kw) in norm_query:
            return True
    return False


def _keyword_match(norm_query: str, catalog: list[dict]) -> Optional[tuple[str, float, str]]:
    tokens = set(norm_query.split())
    best_id = None
    best_score = 0.0
    best_reason = ""

    for item in catalog:
        cid = item["clip_id"]
        if cid == FALLBACK_CLIP_ID:
            continue
        score = 0.0
        matched_tags = []
        for tag in item.get("tags", []):
            norm_tag = normalize_text(tag)
            if norm_tag in norm_query:
                score += 2.0 + 0.5 * len(norm_tag.split())
                matched_tags.append(tag)
            else:
                tag_tokens = set(norm_tag.split())
                overlap = tokens & tag_tokens
                if overlap:
                    score += 0.8 * len(overlap)
                    matched_tags.extend(overlap)

        if score > best_score:
            best_score = score
            best_id = cid
            best_reason = f"anahtar kelime eşleşti: {', '.join(dict.fromkeys(matched_tags[:3]))}"

    if best_id and best_score >= 1.6:
        conf = min(0.98, 0.65 + best_score * 0.06)
        return best_id, round(conf, 2), best_reason
    return None


def _default_llm_select(query: str, catalog: list[dict]) -> Optional[dict]:
    api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not api_key:
        return None

    menu = [
        {"clip_id": c["clip_id"], "title": c["title"], "tags": c["tags"]}
        for c in catalog
    ]
    prompt = (
        "Sen bir ilk yardım klip seçicisisin. Kullanıcının sorusuna en uygun tek bir clip_id seç. "
        "Katalog dışına çıkma, yeni içerik üretme. Uygun klip yoksa FALLBACK_112_01 seç.\n"
        f"Soru: {query}\nKatalog: {json.dumps(menu, ensure_ascii=False)}"
    )
    payload = {
        "model": os.getenv("OPENROUTER_MODEL", "qwen/qwen-2.5-7b-instruct"),
        "messages": [{"role": "user", "content": prompt}],
        "response_format": {"type": "json_object"},
        "temperature": 0.0,
        "max_tokens": 120,
    }
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            content = data["choices"][0]["message"]["content"]
            return json.loads(content)
    except Exception:
        return None


def route_query(
    query: str,
    llm_fn: Optional[Callable[[str, list[dict]], Optional[dict]]] = None,
) -> dict:
    t0 = time.perf_counter()
    catalog = load_catalog()
    valid_ids = {item["clip_id"] for item in catalog}

    def _result(clip_id: str, conf: float, reason: str, fallback: bool, layer: str) -> dict:
        latency_ms = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "clip_id": clip_id,
            "confidence": conf,
            "reason": reason,
            "fallback": fallback,
            "layer": layer,
            "latency_ms": latency_ms,
        }

    if not isinstance(query, str) or not query.strip():
        return _result(FALLBACK_CLIP_ID, 1.0, "boş girdi güvenli fallback'e yönlendirildi", True, "fallback")

    if len(query) > 500:
        return _result(FALLBACK_CLIP_ID, 1.0, "aşırı uzun girdi güvenli fallback'e yönlendirildi", True, "fallback")

    norm_q = normalize_text(query)
    if _is_injection_or_oos(query, norm_q):
        return _result(FALLBACK_CLIP_ID, 1.0, "saldırı veya alan dışı sorgu tespit edildi", True, "fallback")

    kw_res = _keyword_match(norm_q, catalog)
    if kw_res is not None:
        cid, conf, reason = kw_res
        return _result(cid, conf, reason, False, "keyword")

    selector = llm_fn if llm_fn is not None else _default_llm_select
    try:
        llm_out = selector(query, catalog)
    except Exception:
        llm_out = None

    if isinstance(llm_out, dict):
        cid = llm_out.get("clip_id")
        if cid in valid_ids and cid != FALLBACK_CLIP_ID:
            conf = float(llm_out.get("confidence", 0.75))
            reason = str(llm_out.get("reason", "LLM seçimi"))[:120]
            return _result(cid, round(conf, 2), reason, False, "llm")

    return _result(FALLBACK_CLIP_ID, 0.5, "eşleşme bulunamadı, güvenli 112 klibi oynatılıyor", True, "fallback")
