"""catalog.json yükleyici ve şema doğrulayıcı — karar motorunun tek doğruluk kaynağı."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

DEFAULT_CATALOG = Path(__file__).resolve().parents[1] / "catalog.json"
_ID_RE = re.compile(r"^[A-Z0-9_]+$")
_VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
MIN_CLIP_S, MAX_CLIP_S = 10, 60


@dataclass(frozen=True)
class Clip:
    clip_id: str
    video_id: str
    source_url: str
    start_s: int
    end_s: int
    title: str
    tags: tuple[str, ...]


@dataclass(frozen=True)
class Catalog:
    clips: dict[str, Clip]
    fallback_clip_id: str

    @property
    def ids(self) -> frozenset[str]:
        return frozenset(self.clips)

    @property
    def content_ids(self) -> list[str]:
        """Fallback dışındaki klipler, katalog sırasıyla (deterministik)."""
        return [cid for cid in self.clips if cid != self.fallback_clip_id]


def validate_catalog_data(data: dict) -> list[str]:
    """Ham katalog sözlüğünü SPEC §3'e göre denetle. Boş liste = geçerli."""
    errors: list[str] = []
    clips = data.get("clips")
    if not isinstance(clips, list) or not clips:
        return ["clips listesi yok veya boş"]
    seen: set[str] = set()
    for i, c in enumerate(clips):
        cid = c.get("clip_id", f"#{i}")
        if not isinstance(cid, str) or not _ID_RE.match(cid):
            errors.append(f"{cid}: clip_id biçimi geçersiz")
        if cid in seen:
            errors.append(f"{cid}: tekrarlanan clip_id")
        seen.add(cid)
        if not _VIDEO_ID_RE.match(str(c.get("video_id", ""))):
            errors.append(f"{cid}: video_id 11 karakter olmalı")
        if not str(c.get("source_url", "")).startswith("https://www.youtube.com/watch?v="):
            errors.append(f"{cid}: source_url orijinal YouTube linki olmalı")
        s, e = c.get("start_s"), c.get("end_s")
        if not (isinstance(s, int) and isinstance(e, int) and s >= 0):
            errors.append(f"{cid}: start_s/end_s tamsayı olmalı")
        elif not (MIN_CLIP_S <= e - s <= MAX_CLIP_S):
            errors.append(f"{cid}: süre {e - s} sn (10–60 olmalı)")
        for key in ("title", "transcript"):
            if not isinstance(c.get(key), str) or not c[key].strip():
                errors.append(f"{cid}: {key} boş")
        if not isinstance(c.get("tags"), list):
            errors.append(f"{cid}: tags liste olmalı")
    if data.get("fallback_clip_id") not in seen:
        errors.append("fallback_clip_id katalogda yok")
    return errors


def load_catalog(path: Path = DEFAULT_CATALOG) -> Catalog:
    """Kataloğu yükle; şema hatasında ValueError (bozuk katalogla servis başlamasın)."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    errors = validate_catalog_data(data)
    if errors:
        raise ValueError("Katalog geçersiz: " + "; ".join(errors[:5]))
    clips = {
        c["clip_id"]: Clip(
            clip_id=c["clip_id"], video_id=c["video_id"], source_url=c["source_url"],
            start_s=c["start_s"], end_s=c["end_s"], title=c["title"], tags=tuple(c["tags"]),
        )
        for c in data["clips"]
    }
    return Catalog(clips=clips, fallback_clip_id=data["fallback_clip_id"])
