"""Distilled clip catalog: the only source of anything the user is shown."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"
FALLBACK_ID = "FALLBACK_112"


@dataclass(frozen=True)
class Clip:
    clip_id: str
    category: str
    title: str
    source_url: str
    video_id: str
    channel: str
    start_s: int
    end_s: int
    transcript: str
    tags: tuple[str, ...] = field(default_factory=tuple)
    verified: bool = False

    @property
    def duration_s(self) -> int:
        return self.end_s - self.start_s

    @property
    def is_fallback(self) -> bool:
        return self.clip_id == FALLBACK_ID
