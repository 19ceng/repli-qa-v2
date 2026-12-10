"""DrawSelect YouTube segment kataloğu yükleyici ve doğrulayıcı."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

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
