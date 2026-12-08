"""Belirsiz soruda geri dönüş: önceden yazılmış triyaj ağacı (üretim yok).

Kural: ağaçtaki her soru/seçenek sabit metindir, her yaprak katalogdaki bir yanıt klibidir.
"""

import json
from pathlib import Path

import service

CATALOG = json.loads((Path(__file__).resolve().parent.parent / "catalog.json").read_text(encoding="utf-8"))
ANSWER_IDS = {c["clip_id"] for c in CATALOG["clips"] if not c.get("fallback")}


def test_triage_tree_leaves_are_catalog_clips():
    tree = CATALOG["triage"]
    assert tree["question"] and len(tree["options"]) >= 4
    leaves = []
    for room in tree["options"]:
        assert room["label"] and room["question"]
        for opt in room["options"]:
            assert opt["label"]
            leaves.append(opt["clip_id"])
    assert set(leaves) <= ANSWER_IDS, set(leaves) - ANSWER_IDS
    assert len(set(leaves)) >= 15  # katalogun çoğu ağaçtan erişilebilir


def test_vague_question_returns_triage_not_generated_text(monkeypatch):
    monkeypatch.setattr(service, "client", lambda: None)
    r = service.handle("Evde bir şeyler ters gidiyor")
    assert r["decision"]["clip_id"] == CATALOG["fallbacks"]["unsure"]
    assert r["triage"] == CATALOG["triage"]  # birebir katalogdaki sabit ağaç


def test_clear_question_has_no_triage(monkeypatch):
    monkeypatch.setattr(service, "client", lambda: None)
    assert service.handle("musluk damlatıyor")["triage"] is None


class _BoomLLM:
    def complete(self, *a, **k):
        raise AssertionError("belirsiz soru LLM'e gitmemeli")


def test_vague_question_is_deterministic_even_with_llm(monkeypatch):
    monkeypatch.setattr(service, "client", lambda: _BoomLLM())
    for q in ["Evde bir şeyler ters gidiyor", "evde bir sorun var", "bir şey bozuldu ne yapayım"]:
        r = service.handle(q)
        assert r["decision"]["layer"] == "guard", q
        assert r["triage"] is not None, q
