"""Gemini selector via Google AI Studio's free tier (System One stage 2, "Gemini decision").

Same contract as the OpenRouter client: the prompt holds only the question and `clip_id | title | tags` lines,
and the output is forced into a JSON schema whose clip_id is an enum of catalog ids. The model chooses; it
never writes the answer.
"""

from __future__ import annotations

import json
import socket
import urllib.error
import urllib.request

from src.catalog import Clip
from src.llm import MAX_QUERY_CHARS, SYSTEM_TEMPLATE, LLMError, _catalog_lines, parse_choice

API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


def _schema(catalog: dict[str, Clip]) -> dict:
    return {
        "type": "OBJECT",
        "properties": {
            "clip_id": {"type": "STRING", "enum": list(catalog)},
            "confidence": {"type": "NUMBER"},
            "reason": {"type": "STRING"},
        },
        "required": ["clip_id", "confidence", "reason"],
        "propertyOrdering": ["clip_id", "confidence", "reason"],
    }


class GeminiClient:
    def __init__(self, api_key: str, model: str, timeout_s: float,
                 price_in_per_m: float = 0.0, price_out_per_m: float = 0.0):
        self.api_key = api_key
        self.model = model
        self.timeout_s = timeout_s
        # Google AI Studio free tier: nothing is billed, so the real cost per query is 0 $.
        # A paid price per million tokens can be given to compute the equivalent paid cost.
        self.price_in, self.price_out = price_in_per_m, price_out_per_m

    def choose(self, query: str, catalog: dict[str, Clip]) -> dict:
        safe = (query or "")[:MAX_QUERY_CHARS].replace("<", "‹").replace(">", "›")
        body = {
            "systemInstruction": {"parts": [{"text": SYSTEM_TEMPLATE.format(catalog=_catalog_lines(catalog))}]},
            "contents": [{"role": "user", "parts": [{"text": f"<soru>{safe}</soru>"}]}],
            "generationConfig": {
                "temperature": 0,
                "maxOutputTokens": 200,
                "responseMimeType": "application/json",
                "responseSchema": _schema(catalog),
            },
        }
        req = urllib.request.Request(
            API.format(model=self.model), data=json.dumps(body).encode("utf-8"), method="POST",
            headers={"Content-Type": "application/json", "x-goog-api-key": self.api_key},
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_s) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code == 429:
                raise LLMError("Gemini ücretsiz kota sınırına ulaşıldı (HTTP 429)") from exc
            raise LLMError(f"Gemini HTTP {exc.code} hatası.") from exc
        except (socket.timeout, TimeoutError) as exc:
            raise LLMError("LLM zaman aşımına uğradı.") from exc
        except urllib.error.URLError as exc:
            if isinstance(exc.reason, (socket.timeout, TimeoutError)):
                raise LLMError("LLM zaman aşımına uğradı.") from exc
            raise LLMError(f"Gemini'ye bağlanılamadı: {exc.reason}") from exc
        except (json.JSONDecodeError, UnicodeDecodeError) as exc:
            raise LLMError("Gemini yanıtı JSON değil.") from exc

        try:
            text = "".join(p.get("text", "") for p in payload["candidates"][0]["content"]["parts"])
        except (KeyError, IndexError, TypeError) as exc:
            block = (payload.get("promptFeedback") or {}).get("blockReason")
            raise LLMError(f"Gemini yanıt vermedi ({block or 'beklenmeyen biçim'}).") from exc
        choice = parse_choice(text)
        usage = payload.get("usageMetadata") or {}
        prompt = int(usage.get("promptTokenCount") or 0)
        out = int(usage.get("candidatesTokenCount") or 0) + int(usage.get("thoughtsTokenCount") or 0)
        choice["tokens"] = {"prompt": prompt, "completion": out}
        choice["cost_usd"] = round((prompt * self.price_in + out * self.price_out) / 1_000_000, 8)
        return choice
