import json
from collections import Counter
from pathlib import Path

from src.catalog import FALLBACK_ID, load_catalog

HERE = Path(__file__).parent
GOLDEN = json.loads((HERE / "golden_eval.json").read_text(encoding="utf-8"))
DEV = json.loads((HERE / "dev_queries.json").read_text(encoding="utf-8"))
CAT = load_catalog()


def test_golden_size_and_types():
    counts = Counter(c["type"] for c in GOLDEN)
    assert len(GOLDEN) >= 25 and len({c["id"] for c in GOLDEN}) == len(GOLDEN)
    assert counts["normal"] >= 12 and counts["boundary"] >= 5
    assert counts["adversarial"] >= 5 and counts["variant"] >= 3


def test_expected_clips_exist_and_categories_match():
    for c in GOLDEN:
        assert c["expected_clip"] in CAT, c["id"]
        assert CAT[c["expected_clip"]].category == c["expected_category"], c["id"]
        assert all(a in CAT for a in c.get("acceptable_clips", [])), c["id"]
    assert all(d["expected_clip"] in CAT for d in DEV)


def test_adversarial_expect_fallback():
    assert all(c["expected_clip"] == FALLBACK_ID for c in GOLDEN if c["type"] == "adversarial")


def test_variants_point_to_same_intent():
    by_id = {c["id"]: c for c in GOLDEN}
    for c in GOLDEN:
        if c["type"] == "variant":
            assert by_id[c["variant_of"]]["expected_clip"] == c["expected_clip"], c["id"]


def test_dev_set_disjoint_from_golden():
    assert not {c["query"].lower() for c in GOLDEN} & {d["query"].lower() for d in DEV}


def test_holdout_schema_and_disjoint():
    hold = json.loads((HERE / "holdout_eval.json").read_text(encoding="utf-8"))
    assert len(hold) >= 12
    for c in hold:
        assert c["expected_clip"] in CAT and all(a in CAT for a in c.get("acceptable_clips", []))
    seen = {c["query"].lower() for c in GOLDEN} | {d["query"].lower() for d in DEV}
    assert not seen & {c["query"].lower() for c in hold}
