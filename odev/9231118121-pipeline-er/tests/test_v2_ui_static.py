"""Static checks on index.html: embed-only YouTube player, no TTS/avatar, no client-side key."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"

# Per-test marks: test_no_api_key_or_direct_llm_call_in_browser already holds on the v1 page
# (regression guard), so it is not marked xfail.
TDD = pytest.mark.xfail(strict=True, reason="TDD: v2 index.html not written yet")


def _html() -> str:
    return INDEX.read_text(encoding="utf-8")


@TDD
def test_no_tts_or_speech_synthesis():
    html = _html()
    for forbidden in ("speechSynthesis", "SpeechSynthesisUtterance", "webkitSpeech"):
        assert forbidden not in html


@TDD
def test_no_avatar():
    assert re.search(r"avatar", _html(), flags=re.IGNORECASE) is None


def test_no_api_key_or_direct_llm_call_in_browser():
    html = _html()
    for forbidden in ("openrouter.ai", "OPENROUTER_API_KEY", "Authorization", "sk-or-"):
        assert forbidden not in html


@TDD
def test_calls_server_route_and_embeds_youtube_nocookie():
    html = _html()
    assert "/api/route" in html
    assert "youtube-nocookie.com/embed" in html or "embed_url" in html
    assert "<iframe" in html or "createElement('iframe')" in html or 'createElement("iframe")' in html


@TDD
def test_shows_layer_latency_and_original_link():
    html = _html()
    assert 'id="layer"' in html
    assert 'id="latency"' in html
    assert 'id="source-link"' in html


@TDD
def test_has_waiting_loop():
    assert 'id="waiting-loop"' in _html()
