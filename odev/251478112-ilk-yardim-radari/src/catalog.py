"""Distilled clip catalog: the only source of anything the user is shown."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "catalog.json"
FALLBACK_ID = "FALLBACK_112"
MIN_CLIP_S, MAX_CLIP_S = 10, 60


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


def load_catalog(path: Path = CATALOG_PATH) -> dict[str, Clip]:
    """Read catalog.json (a list of records) into {clip_id: Clip}, keeping file order."""
    records = json.loads(Path(path).read_text(encoding="utf-8"))
    catalog: dict[str, Clip] = {}
    for r in records:
        clip = Clip(
            clip_id=r["clip_id"], category=r["category"], title=r["title"], source_url=r["source_url"],
            video_id=r["video_id"], channel=r["channel"], start_s=int(r["start_s"]), end_s=int(r["end_s"]),
            transcript=r["transcript"], tags=tuple(r["tags"]), verified=bool(r.get("verified", False)),
        )
        if clip.clip_id in catalog:
            raise ValueError(f"tekrarlanan clip_id: {clip.clip_id}")
        catalog[clip.clip_id] = clip
    return catalog


def validate_catalog(catalog: dict[str, Clip]) -> list[str]:
    """Return rule violations (empty list = valid catalog)."""
    errors = []
    if FALLBACK_ID not in catalog:
        errors.append(f"{FALLBACK_ID} fallback klibi yok")
    for key, c in catalog.items():
        if key != c.clip_id:
            errors.append(f"{key}: anahtar ile clip_id farklı")
        if not MIN_CLIP_S <= c.duration_s <= MAX_CLIP_S:
            errors.append(f"{c.clip_id}: süre {c.duration_s} sn ({MIN_CLIP_S}-{MAX_CLIP_S} dışında)")
        if not c.source_url.startswith("https://www.youtube.com/watch?v=") or c.video_id not in c.source_url:
            errors.append(f"{c.clip_id}: source_url / video_id tutarsız")
        for name in ("title", "transcript", "channel", "category"):
            if not str(getattr(c, name)).strip():
                errors.append(f"{c.clip_id}: {name} boş")
        if not c.tags:
            errors.append(f"{c.clip_id}: tags boş")
    return errors
