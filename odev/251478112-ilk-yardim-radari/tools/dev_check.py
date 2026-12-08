"""Tuning aid: how the deterministic layers handle tests/dev_queries.json (never the golden set)."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from src.catalog import FALLBACK_ID, load_catalog  # noqa: E402
from src.guard import check  # noqa: E402
from src.keywords import decide, score  # noqa: E402
from src.textnorm import normalize  # noqa: E402

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
cat = load_catalog()
ok = undecided = wrong = 0
for d in json.loads((Path(__file__).resolve().parent.parent / "tests" / "dev_queries.json").read_text(encoding="utf-8")):
    norm = normalize(d["query"])
    hit = check(d["query"], norm)
    got = FALLBACK_ID if hit else (decide(score(norm, cat)) or (None,))[0]
    if got == d["expected_clip"]:
        ok += 1
    elif got is None:
        undecided += 1
        print(f"  -- LLM'e kalır: {d['query']} | {score(norm, cat)[:2]}")
    else:
        wrong += 1
        print(f"  XX YANLIŞ: {d['query']} -> {got} (beklenen {d['expected_clip']})")
print(f"doğru {ok} · karar yok {undecided} · yanlış {wrong}")
