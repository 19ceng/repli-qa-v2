"""v2 catalog rules: real YouTube clips, embed-only, 10-60 s segments, 20+ clips + 1 fallback."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CATALOG_FILE = ROOT / "catalog.json"
YT_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
CATEGORIES = {
    "airflow", "spark", "sql_postgres", "cloud_storage",
    "data_quality", "docker_env", "secrets_safety", "fallback",
}
MEDIA_EXTS = {".mp4", ".mov", ".webm", ".mkv", ".mp3", ".wav", ".m4a"}

pytestmark = pytest.mark.xfail(strict=True, reason="TDD: v2 catalog not written yet")


def _clips() -> list[dict]:
    from src.clips import load_catalog

    return load_catalog()


def test_catalog_file_is_valid_json_list():
    data = json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    assert isinstance(data["clips"], list)


def test_at_least_20_domain_clips_and_exactly_one_fallback():
    clips = _clips()
    fallback = [c for c in clips if c["category"] == "fallback"]
    domain = [c for c in clips if c["category"] != "fallback"]
    assert len(domain) >= 20
    assert len(fallback) == 1
    assert fallback[0]["clip_id"] == "FALLBACK_01"


def test_clip_ids_unique_and_categories_known():
    clips = _clips()
    ids = [c["clip_id"] for c in clips]
    assert len(ids) == len(set(ids))
    assert {c["category"] for c in clips} <= CATEGORIES
    # every domain category has at least 2 clips to choose between
    for cat in CATEGORIES - {"fallback"}:
        assert sum(c["category"] == cat for c in clips) >= 2, cat


def test_every_clip_is_a_10_to_60_second_youtube_segment_with_original_link():
    for c in _clips():
        assert YT_ID.match(c["youtube_id"]), c["clip_id"]
        assert isinstance(c["start"], int) and isinstance(c["end"], int), c["clip_id"]
        assert c["start"] >= 0, c["clip_id"]
        assert 10 <= c["end"] - c["start"] <= 60, c["clip_id"]
        assert c["url"].startswith("https://www.youtube.com/watch?v=" + c["youtube_id"]), c["clip_id"]
        assert f"t={c['start']}s" in c["url"], c["clip_id"]
        assert c["channel"] and c["video_title"] and c["title"], c["clip_id"]
        assert c["segment_basis"], c["clip_id"]


def test_domain_clips_have_english_and_turkish_keywords():
    for c in _clips():
        if c["category"] == "fallback":
            continue
        assert c["keywords"]["en"], c["clip_id"]
        assert c["keywords"]["tr"], c["clip_id"]


def test_no_media_files_or_download_links_in_submission():
    media = [p for p in ROOT.rglob("*") if p.suffix.lower() in MEDIA_EXTS]
    assert media == []
    raw = CATALOG_FILE.read_text(encoding="utf-8").lower()
    for forbidden in ("googlevideo.com", "download", ".mp4", "yt-dlp"):
        assert forbidden not in raw


def test_loader_rejects_out_of_range_segment(tmp_path):
    from src.clips import CatalogError, load_catalog

    good = json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    bad = json.loads(json.dumps(good))
    bad["clips"][0]["end"] = bad["clips"][0]["start"] + 61
    path = tmp_path / "bad.json"
    path.write_text(json.dumps(bad), encoding="utf-8")
    with pytest.raises(CatalogError):
        load_catalog(path)


def test_loader_rejects_catalog_without_fallback(tmp_path):
    from src.clips import CatalogError, load_catalog

    data = json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    data["clips"] = [c for c in data["clips"] if c["clip_id"] != "FALLBACK_01"]
    path = tmp_path / "nofallback.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    with pytest.raises(CatalogError):
        load_catalog(path)
