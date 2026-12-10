"""DrawSelect YouTube segment kataloğu yükleyici, doğrulayıcı ve embed URL üreticisi."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CATALOG_PATH = PROJECT_ROOT / "catalog.json"


def load_catalog(catalog_path: Path | str | None = None) -> dict[str, dict[str, Any]]:
    """catalog.json dosyasını clip_id -> klip kaydı sözlüğü olarak yükler."""
    path = Path(catalog_path) if catalog_path else DEFAULT_CATALOG_PATH
    data = json.loads(path.read_text(encoding="utf-8"))
    clips = data.get("clips", [])
    return {
        str(item["clip_id"]): item
        for item in clips
        if isinstance(item, dict) and item.get("clip_id")
    }


def is_valid_clip(clip_id: Any, catalog: dict[str, dict[str, Any]] | None = None) -> bool:
    """Verilen clip_id değerinin katalogda tanımlı olup olmadığını döndürür."""
    if not isinstance(clip_id, str) or not clip_id:
        return False
    cat = catalog if catalog is not None else load_catalog()
    return clip_id in cat


def get_clip(clip_id: str, catalog: dict[str, dict[str, Any]] | None = None) -> dict[str, Any] | None:
    """Katalogdaki klip kaydını döndürür; yoksa None döner."""
    cat = catalog if catalog is not None else load_catalog()
    return cat.get(clip_id)


def get_all_clips(catalog: dict[str, dict[str, Any]] | None = None) -> list[dict[str, Any]]:
    """Katalogdaki tüm klip kayıtlarını liste olarak döndürür."""
    cat = catalog if catalog is not None else load_catalog()
    return list(cat.values())


def extract_youtube_id(clip: dict[str, Any]) -> str:
    """Klip kaydından YouTube video ID değerini çıkarır."""
    if clip.get("youtube_id"):
        return str(clip["youtube_id"]).strip()

    source_url = str(clip.get("source_url") or clip.get("youtube_url") or "").strip()
    if not source_url:
        raise ValueError(f"Klip için source_url bulunamadı: {clip.get('clip_id')}")

    parsed = urlparse(source_url)
    if parsed.netloc in {"youtu.be", "www.youtu.be"}:
        vid = parsed.path.lstrip("/").split("/")[0]
    else:
        qs = parse_qs(parsed.query)
        vid = (qs.get("v") or [""])[0]

    if not vid:
        raise ValueError(f"Geçerli YouTube ID çıkarılamadı: {source_url}")
    return vid


def build_embed_url(clip: dict[str, Any]) -> str:
    """Klip kaydının start_s ve end_s aralığı için YouTube embed URL'si üretir."""
    vid = extract_youtube_id(clip)
    start_s = int(clip["start_s"])
    end_s = int(clip["end_s"])
    if start_s < 0 or end_s <= start_s:
        raise ValueError(f"Geçersiz zaman aralığı ({start_s}-{end_s}) -> {clip.get('clip_id')}")
    return f"https://www.youtube-nocookie.com/embed/{vid}?start={start_s}&end={end_s}"
