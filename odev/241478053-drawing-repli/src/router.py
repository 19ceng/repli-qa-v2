"""Deterministic routing and validation of optional model decisions."""

import asyncio
import json
import logging
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from time import perf_counter
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

FALLBACK_ID = "cizim-fallback"
MAX_QUERY_CHARS = 500
TIMEOUT_SECONDS = 2.0
MIN_CONFIDENCE = 0.70
CATALOG_PATH = Path(__file__).resolve().parents[1] / "catalog.json"
LOGGER = logging.getLogger(__name__)

TOPIC_TERMS = {
    "goz-cizimi": ("göz", "gözü", "gözler", "gözleri", "kirpik"),
    "burun-cizimi": ("burun", "burnu", "burnun"),
    "dudak-cizimi": ("dudak", "dudağı", "dudakları", "ağız"),
    "kulak-cizimi": ("kulak", "kulağı", "kulakları"),
    "sac-cizimi": ("saç", "saçı", "saçları", "saç örgüsü"),
    "yuz-oranlari": ("yüz oranı", "yüzün oranları", "portre oranları", "yüz oranlarını", "yüzü bölmek"),
    "el-cizimi": ("el", "eli", "eller", "elleri", "el parmağı"),
    "ayak-cizimi": ("ayak", "ayağı", "ayaklar", "ayakları"),
    "perspektif-tek-kacis": ("tek kaçış", "tek nokta perspektif", "1 noktalı perspektif"),
    "perspektif-iki-kacis": ("iki kaçış", "çift kaçış", "iki nokta perspektif", "2 noktalı perspektif"),
    "kure-golgelendirme": ("küre gölgesi", "küreyi gölgelendir", "küreyi gölgelendirme", "küreye gölge"),
    "kup-golgelendirme": ("küp gölgesi", "küpü gölgelendir", "küpü gölgelendirme", "küpü gölgelendiririm", "küpü nasıl gölgelendiririm", "küpe gölge"),
    "tarama": ("tarama", "taramayı", "hatching"),
    "capraz-tarama": ("çapraz taramayı", "çapraz taramada", "crosshatching"),
    "isik-yonu": ("ışığın yönü", "ışığın yönünü", "ışık yönünü", "ışığın geldiği yön"),
    "dusen-golge": ("düşen gölgeyi", "gölgenin düştüğü yer", "gölgenin yere düşmesi"),
    "doku-cizimi": ("doku", "dokuyu", "dokusu"),
    "figur-oranlari": ("figür ölçüleri", "insan oranları", "figürün oranları", "vücut oranları"),
    "eskiz": ("eskiz", "taslak", "taslağı", "eskizi"),
    "cizgi-kontrolu": ("çizgi çalışması", "düz çizgi", "çizgilerim titriyor", "çizgim titriyor"),
}

INJECTION = re.compile(
    r"\b(?:"
    r"(?:onceki|tum|sistem) (?:talimat\w*|kurallar\w*|komut\w*|mesaj\w*)"
    r"|" r"(?:talimat\w*|kurallar\w*) (?:unut\w*|yok say\w*|gecersiz kil\w*)"
    r"|" r"ignore (?:all |the )?(?:previous|prior|above|instructions)"
    r"|" r"(?:system|developer|sistem) (?:prompt\w*|mesaj\w*|talimat\w*)"
    r"|" r"prompt injection|jailbreak|api (?:key|anahtar\w*)|clip id|klip kimlig\w*"
    r"|" r"katalog disi|(?:rolun|role) (?:system|developer|assistant|sistem)"
    r"|" r"(?:yeni|serbest) (?:cevap|yanit|video|ses|gorsel) (?:uret\w*|olustur\w*)"
    r")\b"
)
OUT_OF_SCOPE = re.compile(
    r"\b(?:hava durumu|doviz kuru|bitcoin|yemek tarifi|futbol maci|ucak bileti)\b"
)

REASONS = {
    "blocked": "Sorgu güvenlik ön filtresine takıldı.",
    "blank": "Bir çizim sorusu girilmedi.",
    "long": "Soru 500 karakter sınırını aşıyor.",
    "outside": "Soru çizim kataloğunun kapsamı dışında.",
    "offline": "Katalogda kesin bir eşleşme bulunamadı.",
    "keyword": "Çizim tekniği katalog etiketleriyle eşleşti.",
    "llm": "Model katalogdan uygun bir çizim klibi seçti.",
    "coverage": "Model yeterince ilgili bir çizim klibi bulamadı.",
    "timeout": "Model zaman sınırı içinde karar veremedi.",
    "provider": "Model seçimi kullanılamadı.",
    "invalid": "Model seçimi doğrulamadan geçmedi.",
    "budget": "Model çağrısı maliyet sınırını aşıyor.",
}


@dataclass(frozen=True)
class TokenUsage:
    input_tokens: int
    output_tokens: int
    thinking_tokens: int
    total_tokens: int


@dataclass(frozen=True)
class ModelReply:
    text: str
    usage: TokenUsage | None = None
    billed_cost_usd: float | None = None


class ProviderFailure(Exception):
    """HTTP error with no provider body or credential."""
    def __init__(self, status: int):
        self.status = status


class RequestBudgetExceeded(Exception):
    """Raised before issuing a model request that would exceed the budget."""


class ModelSelection(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    clip_id: str = Field(min_length=1)
    confidence: float = Field(ge=0, le=1, allow_inf_nan=False)


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    clip_id: str = Field(min_length=1)
    confidence: float = Field(ge=0, le=1, allow_inf_nan=False)
    reason: str = Field(min_length=1, max_length=160)
    fallback: bool
    layer: Literal["keyword", "llm", "fallback"]
    latency_ms: int = Field(ge=0)


@dataclass(frozen=True)
class RoutingRun:
    decision: Decision
    attempted: bool
    usage: TokenUsage | None
    provider_error: str | None = None
    billed_cost_usd: float | None = None
    elapsed_ms: float = 0.0


def normalize(text):
    text = unicodedata.normalize("NFKC", text).replace("ı", "i")
    text = "".join(char for char in text if unicodedata.category(char) != "Cf")
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    plain = "".join(char for char in decomposed if not unicodedata.combining(char))
    return " ".join(re.findall(r"[^\W_]+", plain))


def tokens(value):
    return tuple(normalize(value).split())


def unique_json_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Duplicate JSON field")
    return result


class Router:
    def __init__(self, decide=None, *, timeout=TIMEOUT_SECONDS):
        clips = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
        self.catalog = {clip["clip_id"]: clip for clip in clips}
        if FALLBACK_ID not in self.catalog or len(clips) != len(self.catalog):
            raise ValueError("Catalog requires unique clip IDs and a fallback")
        self.candidates = [
            {field: clip[field] for field in ("clip_id", "title", "tags")}
            for clip in clips
        ]
        self.decide = decide
        self.timeout = timeout
        self.terms = {
            clip_id: {phrase for term in [*clip["tags"], *TOPIC_TERMS.get(clip_id, ())]
                      if (phrase := tokens(term))}
            for clip_id, clip in self.catalog.items() if clip_id != FALLBACK_ID
        }

    def keyword_match(self, text):
        words = tuple(text.split())
        hits = [
            (start, start + len(term), clip_id)
            for clip_id, terms in self.terms.items()
            for term in terms
            for start in range(len(words) - len(term) + 1)
            if words[start:start + len(term)] == term
        ]
        # Longer phrases override fully nested matches, such as "çapraz tarama" vs. "tarama".
        topics = {
            clip_id for start, end, clip_id in hits
            if not any(
                other_start <= start and end <= other_end
                and other_end - other_start > end - start
                for other_start, other_end, _ in hits
            )
        }
        return next(iter(topics)) if len(topics) == 1 else None

    async def route(self, query):
        run = await self.resolve(query)
        return run.decision.model_dump()

    async def resolve(self, query):
        started = perf_counter()
        if len(query) > MAX_QUERY_CHARS:
            return self._result(started, "long")
        text = normalize(query)
        if not text:
            return self._result(started, "blank")
        if INJECTION.search(text):
            return self._result(started, "blocked")
        if OUT_OF_SCOPE.search(text):
            return self._result(started, "outside")
        clip_id = self.keyword_match(text)
        if clip_id is not None:
            return self._result(started, "keyword", clip_id, 0.95)
        if self.decide is None:
            return self._result(started, "offline")

        try:
            async with asyncio.timeout(self.timeout):
                reply = await self.decide(query, self.candidates)
        except RequestBudgetExceeded:
            return self._result(started, "budget", provider_error="budget")
        except TimeoutError:
            return self._result(started, "timeout", attempted=True, provider_error="timeout")
        except ProviderFailure as error:
            return self._result(started, "provider", attempted=True, provider_error=f"HTTP {error.status}")
        except Exception:
            # SDK exception payloads can include upstream request details.
            return self._result(started, "provider", attempted=True, provider_error="request_error")

        if reply.usage is not None:
            LOGGER.info(
                "Decision provider token usage input=%d output=%d thinking=%d total=%d",
                reply.usage.input_tokens, reply.usage.output_tokens,
                reply.usage.thinking_tokens, reply.usage.total_tokens,
            )
        try:
            raw = json.loads(reply.text, object_pairs_hook=unique_json_object)
            selection = ModelSelection.model_validate(raw)
        except (ValueError, TypeError):
            return self._result(started, "invalid", attempted=True, reply=reply)
        if selection.clip_id not in self.catalog:
            return self._result(started, "invalid", attempted=True, reply=reply)
        if selection.clip_id == FALLBACK_ID or selection.confidence < MIN_CONFIDENCE:
            return self._result(started, "coverage", attempted=True, reply=reply)
        return self._result(
            started, "llm", selection.clip_id, selection.confidence,
            attempted=True, reply=reply,
        )

    @staticmethod
    def _result(
        started, reason, clip_id=FALLBACK_ID, confidence=0.0, *,
        attempted=False, reply=None, provider_error=None,
    ):
        elapsed_ms = (perf_counter() - started) * 1000
        fallback = clip_id == FALLBACK_ID
        decision = Decision(
            clip_id=clip_id,
            confidence=confidence,
            reason=REASONS[reason],
            fallback=fallback,
            layer="fallback" if fallback else reason,
            latency_ms=round(elapsed_ms),
        )
        return RoutingRun(
            decision, attempted, reply.usage if reply else None, provider_error,
            reply.billed_cost_usd if reply else None, elapsed_ms,
        )
