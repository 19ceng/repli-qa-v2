import json
from pathlib import Path

import pytest

from src.catalog import load_catalog
from src.textnorm import normalize

pytestmark = pytest.mark.xfail(strict=True, reason="TDD-red: anahtar kelime katmanı henüz yok")
CAT = load_catalog()
DEV = json.loads((Path(__file__).parent / "dev_queries.json").read_text(encoding="utf-8"))


def test_clear_match_decides():
    from src.keywords import decide, score
    s = score(normalize("Mutfakta kaynar su döküldü, elim yandı"), CAT)
    assert s[0][0] == "YANIK" and decide(s)[0] == "YANIK"


def test_age_specific_tags_win():
    from src.keywords import decide, score
    assert decide(score(normalize("bebek tıkandı nefes alamıyor"), CAT))[0] == "TIKANMA_BEBEK"


def test_no_signal_and_ties_do_not_decide():
    from src.keywords import decide, score
    assert score(normalize("merhaba nasılsınız"), CAT) == []
    assert decide([]) is None
    assert decide([("YANIK", 2.0), ("ELEKTRIK_CARPMASI", 2.0)]) is None


def test_fallback_clip_never_scored():
    from src.keywords import score
    assert all(cid != "FALLBACK_112" for cid, _ in score(normalize("112'yi aradım"), CAT))


def test_dev_set_few_confident_mistakes():
    from src.keywords import decide, score
    answers = [d for d in DEV if d["expected_clip"] != "FALLBACK_112"]
    decided = wrong = 0
    for d in answers:
        got = decide(score(normalize(d["query"]), CAT))
        if got:
            decided += 1
            wrong += got[0] != d["expected_clip"]
    assert wrong <= len(answers) * 0.10
    assert decided >= len(answers) * 0.5
