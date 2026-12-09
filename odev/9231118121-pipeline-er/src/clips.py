"""Load and validate catalog.json (v2): embed-only YouTube segments of 10-60 seconds."""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

CATALOG_PATH = Path(__file__).resolve().parent.parent / "catalog.json"
FALLBACK_ID = "FALLBACK_01"
MIN_SECONDS, MAX_SECONDS = 10, 60
CATEGORIES = frozenset(
    {"airflow", "spark", "sql_postgres", "cloud_storage", "data_quality", "docker_env", "secrets_safety", "fallback"}
)
_YT_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
_REQUIRED = (
    "clip_id", "category", "title", "youtube_id", "start_s", "end_s", "source_url",
    "channel", "video_title", "segment_basis", "transcript", "tags",
)


class CatalogError(ValueError):
    """Raised when catalog.json breaks a v2 rule."""


def _validate(clip: dict) -> None:
    missing = [k for k in _REQUIRED if k not in clip]
    if missing:
        raise CatalogError(f"{clip.get('clip_id', '?')}: missing {missing}")
    cid = clip["clip_id"]
    if clip["category"] not in CATEGORIES:
        raise CatalogError(f"{cid}: unknown category {clip['category']!r}")
    if not _YT_ID.match(clip["youtube_id"]):
        raise CatalogError(f"{cid}: bad youtube_id")
    start, end = clip["start_s"], clip["end_s"]
    if not (isinstance(start, int) and isinstance(end, int) and start >= 0):
        raise CatalogError(f"{cid}: start_s/end_s must be non-negative integers")
    if not MIN_SECONDS <= end - start <= MAX_SECONDS:
        raise CatalogError(f"{cid}: segment is {end - start}s, must be {MIN_SECONDS}-{MAX_SECONDS}s")
    if not clip["source_url"].startswith(f"https://www.youtube.com/watch?v={clip['youtube_id']}"):
        raise CatalogError(f"{cid}: source_url must link to the original YouTube video")
    if not str(clip["transcript"]).strip() or not isinstance(clip["tags"], list) or not clip["tags"]:
        raise CatalogError(f"{cid}: transcript and tags are required")


def load_catalog(path: Path | None = None) -> list[dict]:
    """Return the validated clip list; raise CatalogError on any rule violation."""
    data = json.loads(Path(path or CATALOG_PATH).read_text(encoding="utf-8"))
    clips = data.get("clips") if isinstance(data, dict) else None
    if not isinstance(clips, list) or not clips:
        raise CatalogError("catalog must contain a non-empty 'clips' list")
    for clip in clips:
        _validate(clip)
    ids = [c["clip_id"] for c in clips]
    if len(ids) != len(set(ids)):
        raise CatalogError("duplicate clip_id")
    fallbacks = [c for c in clips if c["category"] == "fallback"]
    if len(fallbacks) != 1 or fallbacks[0]["clip_id"] != FALLBACK_ID:
        raise CatalogError(f"catalog needs exactly one fallback clip named {FALLBACK_ID}")
    return clips


@lru_cache(maxsize=1)
def _by_id() -> dict[str, dict]:
    return {c["clip_id"]: c for c in load_catalog()}


def clips_by_id() -> dict[str, dict]:
    """Cached {clip_id: clip} map of the shipped catalog."""
    return _by_id()


def clip_ids() -> frozenset[str]:
    return frozenset(_by_id())


def embed_url(clip: dict) -> str:
    return (
        f"https://www.youtube-nocookie.com/embed/{clip['youtube_id']}"
        f"?start={clip['start_s']}&end={clip['end_s']}&autoplay=1&rel=0&playsinline=1"
    )


def public_view(clip: dict) -> dict:
    """The fields the browser needs to embed a clip (no routing internals)."""
    keys = ("clip_id", "category", "title", "youtube_id", "start_s", "end_s", "source_url", "channel", "video_title", "transcript")
    view = {k: clip[k] for k in keys}
    view["embed_url"] = embed_url(clip)
    return view
