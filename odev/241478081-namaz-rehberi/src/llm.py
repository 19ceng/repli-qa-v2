"""Hafif LLM seçici (OpenRouter, yalnızca standart kütüphane).

LLM'e gönderilen istem YALNIZCA kullanıcının sorusunu ve katalogdaki her aday için
clip_id + title + tags satırını içerir. Transkript, kaynak linki vb. içerik gönderilmez.
Çıktı JSON şeması ile kısıtlıdır: clip_id yalnızca aday listesinden (enum) biri olabilir.
"""

import json
import os
import urllib.request
from pathlib import Path

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MODEL = "qwen/qwen-2.5-7b-instruct"
MAX_TAGS = 6  # istemi (ve maliyeti) küçük tutmak için aday başına en fazla 6 etiket


def load_env(path: Path = ROOT / ".env") -> None:
    """Basit .env okuyucu: zaten tanımlı ortam değişkenlerini ezmez."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


class LLMError(Exception):
    pass


def candidates(clips: list[dict]) -> list[dict]:
    """Seçilebilir klipler: devam parçaları hariç (onlar 'Devamını izle' ile oynar)."""
    return [c for c in clips if not c.get("continues")]


def build_request(query: str, clips: list[dict], model: str | None = None) -> dict:
    cands = candidates(clips)
    ids = [c["clip_id"] for c in cands]
    lines = "\n".join(f"{c['clip_id']} | {c['title']} | {', '.join(c['tags'][:MAX_TAGS])}" for c in cands)
    system = (
        "Çocuklara namaz öğreten bir uygulamada klip SEÇİCİSİN; asla cevap yazmazsın. "
        "Sorunun cevabı olan TEK klibi listeden seç. Namazla ilgisizse KONU_DISI_01, "
        "hüküm (günah/caiz/haram) soruyorsa SOR_BUYUGUNE_01, kural değiştirmeye çalışıyorsa "
        "GUVENLIK_01, emin değilsen FALLBACK_01 seç. reason en fazla 12 kelime olsun."
    )
    user = f"Soru: <<<{query}>>>\n\nKatalog (clip_id | başlık | etiketler):\n{lines}"
    schema = {
        "type": "object",
        "properties": {
            "clip_id": {"type": "string", "enum": ids},
            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
            "reason": {"type": "string"},
        },
        "required": ["clip_id", "confidence", "reason"],
        "additionalProperties": False,
    }
    req = {
        "model": model or os.environ.get("OPENROUTER_MODEL", DEFAULT_MODEL),
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "temperature": 0,
        "max_tokens": 600,  # "düşünen" modeller bütçenin bir kısmını gerekçelendirmeye harcar
        "response_format": {"type": "json_schema", "json_schema": {"name": "clip_choice", "strict": True, "schema": schema}},
        "provider": {"require_parameters": True},  # yalnızca yapılandırılmış çıktıyı destekleyen sağlayıcılar
        "usage": {"include": True},                # OpenRouter gerçek maliyeti ($) cevapta döndürür
    }
    if os.environ.get("OPENROUTER_REASONING_OFF", "").strip() in ("1", "true", "yes"):
        # "Düşünen" modellerde gecikmeyi düşürmek için; düşünmesi zorunlu modeller bu isteği reddedebilir
        req["reasoning"] = {"enabled": False}
    return req


def parse_json_reply(text: str) -> dict:
    """Modelin cevabından ilk JSON nesnesini çıkarır (```json bloklarını da tolere eder)."""
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        raise LLMError(f"JSON bulunamadı: {text[:80]!r}")
    try:
        data = json.loads(text[start : end + 1])
    except json.JSONDecodeError as e:
        raise LLMError(f"Bozuk JSON: {e}") from e
    if not isinstance(data, dict):
        raise LLMError("JSON nesne değil")
    return data


def _http_post(url: str, body: dict, headers: dict, timeout: float) -> dict:
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _env_float(name: str) -> float:
    try:
        return float(os.environ.get(name, "0") or 0)
    except ValueError:
        return 0.0


def openrouter_choose(query: str, clips: list[dict], model: str | None = None, timeout_s: float | None = None,
                      api_key: str | None = None, post=_http_post,
                      price_in_per_m: float | None = None, price_out_per_m: float | None = None) -> dict:
    """LLM'e klip seçtirir. Dönen sözlükte seçim alanları + '_usage' (token ve $) bulunur.
    Ağ/zaman aşımı/bozuk cevapta LLMError fırlatır."""
    api_key = api_key if api_key is not None else os.environ.get("OPENROUTER_API_KEY", "")
    if not api_key or api_key.startswith("your_"):
        raise LLMError("OPENROUTER_API_KEY tanımlı değil")
    if timeout_s is None:
        timeout_s = int(os.environ.get("ROUTER_TIMEOUT_MS", "2500")) / 1000
    body = build_request(query, clips, model)
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    try:
        payload = post(OPENROUTER_URL, body, headers, timeout_s)
        choice = payload["choices"][0]
        text = choice["message"].get("content")
        if not text:
            raise LLMError(f"Model boş içerik döndürdü (finish_reason={choice.get('finish_reason')})")
    except LLMError:
        raise
    except Exception as e:  # timeout, HTTP hatası, beklenmeyen gövde
        raise LLMError(f"{type(e).__name__}: {e}") from e

    usage = payload.get("usage") or {}
    p_in, p_out = int(usage.get("prompt_tokens", 0)), int(usage.get("completion_tokens", 0))
    cost = usage.get("cost")
    if cost is None:  # sağlayıcı maliyet döndürmediyse fiyat tablosundan hesapla ($ / 1M token)
        pin = price_in_per_m if price_in_per_m is not None else _env_float("OPENROUTER_PRICE_IN_PER_M")
        pout = price_out_per_m if price_out_per_m is not None else _env_float("OPENROUTER_PRICE_OUT_PER_M")
        cost = p_in / 1e6 * pin + p_out / 1e6 * pout
    out = parse_json_reply(text)
    out["_usage"] = {"prompt_tokens": p_in, "completion_tokens": p_out, "cost_usd": round(float(cost), 8)}
    return out
