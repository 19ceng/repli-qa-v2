import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))


class FakeLLM:
    """OpenRouter yerine geçen sahte istemci: ne döneceğini test belirler, çağrıları sayar."""

    def __init__(self, content=None, exc=None):
        self.content, self.exc, self.calls = content, exc, []

    def complete(self, messages, schema, timeout_s):
        self.calls.append({"messages": messages, "schema": schema})
        if self.exc:
            raise self.exc
        text = self.content if isinstance(self.content, str) else json.dumps(self.content)
        return {"content": text, "usage": {"prompt_tokens": 420, "completion_tokens": 30}, "model": "fake/model"}


MINI_CATALOG = {
    "fallbacks": {"unsure": "FALLBACK_BELIRSIZ", "offtopic": "FALLBACK_KAPSAM_DISI", "guard": "FALLBACK_KAPSAM_DISI"},
    "clips": [
        {"clip_id": "MUSLUK_CONTA_01", "category": "tesisat", "title": "Damlatan musluğun contasını değiştirme",
         "video_id": "aaaaaaaaaaa", "start_s": 20, "end_s": 70, "tags": ["musluk", "conta", "damlatma"],
         "keywords": ["musluk damlat", "conta"]},
        {"clip_id": "SIGORTA_01", "category": "elektrik", "title": "Sigorta atıyor: sebebini bulma",
         "video_id": "bbbbbbbbbbb", "start_s": 10, "end_s": 55, "tags": ["sigorta", "şalter", "kaçak akım"],
         "keywords": ["sigorta at", "salter"]},
        {"clip_id": "FALLBACK_BELIRSIZ", "category": "sistem", "title": "Belirti net değil", "fallback": True,
         "video_id": "ccccccccccc", "start_s": 0, "end_s": 15, "tags": [], "keywords": []},
        {"clip_id": "FALLBACK_KAPSAM_DISI", "category": "sistem", "title": "Bu iş ev tamiri değil", "fallback": True,
         "video_id": "ddddddddddd", "start_s": 0, "end_s": 15, "tags": [], "keywords": []},
    ],
}


@pytest.fixture
def catalog():
    return json.loads(json.dumps(MINI_CATALOG))


@pytest.fixture
def fake_llm():
    return FakeLLM
