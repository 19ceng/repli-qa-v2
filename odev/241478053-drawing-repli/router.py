"""Select a clip ID from a local drawing catalog."""

import json
from dataclasses import dataclass
from pathlib import Path
from time import perf_counter

FALLBACK_ID = "cizim-fallback"
CATALOG_PATH = Path(__file__).with_name("catalog.json")


@dataclass(frozen=True)
class ModelReply:
    text: str


class Router:
    def __init__(self, decide=None):
        clips = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
        self.catalog = {clip["clip_id"]: clip for clip in clips}
        self.candidates = [
            {field: clip[field] for field in ("clip_id", "title", "tags")}
            for clip in clips
        ]
        self.decide = decide

    async def route(self, query):
        started = perf_counter()
        choice = (await self.decide(query, self.candidates)) if query.strip() and self.decide else None
        clip_id = FALLBACK_ID
        confidence = 0
        if choice:
            data = json.loads(choice.text)
            if set(data) == {"clip_id", "confidence"} and data["clip_id"] in self.catalog:
                clip_id = data["clip_id"]
                confidence = data["confidence"]
        fallback = clip_id == FALLBACK_ID
        return {
            "clip_id": clip_id,
            "confidence": 0 if fallback else confidence,
            "reason": "Genel giriş klibi seçildi." if fallback else "Katalog eşleşmesi seçildi.",
            "fallback": fallback,
            "layer": "fallback" if fallback else "llm",
            "latency_ms": round((perf_counter() - started) * 1000),
        }
