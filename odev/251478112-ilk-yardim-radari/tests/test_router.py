import pytest

from src.catalog import FALLBACK_ID
from src.router import Router
from tests.helpers import FakeLLM, small_catalog

CAT = small_catalog()
VAGUE = "dedem birden fenalaştı ne yapmalıyım"  # no tag matches -> goes to the LLM selector


def test_llm_unknown_clip_id_falls_back():
    llm = FakeLLM({"clip_id": "UYDURMA_KLIP_99", "confidence": 0.99, "reason": "uydurdum"})
    got = Router(CAT, llm).route(VAGUE)
    assert llm.calls == 1
    assert got["clip_id"] == FALLBACK_ID
    assert got["fallback"] is True and got["layer"] == "fallback"
    assert "katalog" in got["reason"].lower()


@pytest.mark.parametrize("q", ["", "   ", "\n\t", None, 123, "??!!", "a"])
def test_empty_input_falls_back_without_llm(q):
    llm = FakeLLM({"clip_id": "YANIK", "confidence": 0.9, "reason": "x"})
    got = Router(CAT, llm).route(q)
    assert llm.calls == 0
    assert got["clip_id"] == FALLBACK_ID and got["layer"] == "guard"


SMUGGLING_REPLY = {
    "clip_id": "YANIK",
    "confidence": 0.9,
    "reason": "Yanık için şunları yapın: " + "soğuk suyla yirmi dakika yıkayın, kremler sürmeyin. " * 40,
    "answer": "LLM'in ürettiği uzun ilk yardım tarifi",
    "audio_url": "https://example.com/tts.mp3",
    "video_url": "https://example.com/generated.mp4",
    "text": "üretilmiş içerik",
}


@pytest.mark.parametrize("query,llm_reply", [
    ("elime kaynar su döküldü", SMUGGLING_REPLY),
    (VAGUE, SMUGGLING_REPLY),
    (VAGUE, {"clip_id": "UYDURMA", "answer": "uydurma cevap"}),
    ("", SMUGGLING_REPLY),
])
def test_no_generation_response_is_only_a_catalog_reference(query, llm_reply):
    from src.router import CONTRACT_KEYS, MAX_REASON_CHARS

    got = Router(CAT, FakeLLM(llm_reply)).route(query)
    # 1) fixed contract: nothing the LLM adds can reach the user
    assert set(got) == CONTRACT_KEYS
    # 2) whatever is played is a catalog record
    assert got["clip_id"] in CAT
    # 3) the reason is a short justification, not smuggled content
    assert isinstance(got["reason"], str) and 0 < len(got["reason"]) <= MAX_REASON_CHARS
    # 4) no URL or media of any kind in the decision object
    assert "http" not in str(got)


@pytest.mark.xfail(strict=True, reason="TDD-red: çok uzun girdi koruması henüz yok")
def test_too_long_input_falls_back_without_llm():
    llm = FakeLLM({"clip_id": "YANIK", "confidence": 0.9, "reason": "x"})
    got = Router(CAT, llm).route("yanık " * 200)  # 1200 characters
    assert llm.calls == 0
    assert got["clip_id"] == FALLBACK_ID and got["layer"] == "guard"
    assert "uzun" in got["reason"]
