"""5 · Katalog bütünlüğü (SPEC §3): gerçek catalog.json üzerinde koşar."""

import json
import re
from pathlib import Path

CATALOG = json.loads((Path(__file__).resolve().parent.parent / "catalog.json").read_text(encoding="utf-8"))
CLIPS = CATALOG["clips"]
ANSWERS = [c for c in CLIPS if not c.get("fallback")]
REQUIRED = {"clip_id", "category", "title", "source_url", "video_id", "channel", "video_title",
            "start_s", "end_s", "transcript", "tags", "keywords"}


def test_minimum_size():
    assert len(ANSWERS) >= 20
    assert any(c.get("fallback") for c in CLIPS)


def test_unique_ids():
    ids = [c["clip_id"] for c in CLIPS]
    assert len(ids) == len(set(ids))


def test_required_fields():
    for c in CLIPS:
        missing = REQUIRED - set(c)
        assert not missing, f"{c['clip_id']}: eksik {missing}"


def test_duration_10_to_60_seconds():
    for c in CLIPS:
        dur = c["end_s"] - c["start_s"]
        assert 10 <= dur <= 60, f"{c['clip_id']}: {dur} sn"


def test_source_is_youtube_and_matches_video_id():
    for c in CLIPS:
        assert re.fullmatch(r"[A-Za-z0-9_-]{11}", c["video_id"]), c["clip_id"]
        assert c["source_url"] == f"https://www.youtube.com/watch?v={c['video_id']}", c["clip_id"]


def test_transcript_present():
    for c in CLIPS:
        assert len(c["transcript"].split()) >= 8, c["clip_id"]


def test_fallback_ids_exist():
    ids = {c["clip_id"] for c in CLIPS}
    for fid in CATALOG["fallbacks"].values():
        assert fid in ids
