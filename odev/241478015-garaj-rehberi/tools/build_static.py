import json
import sys
from pathlib import Path
from shutil import copyfile, copytree

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.decision import BLOCKED, PATTERNS, PROCEDURE

output = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public"
if output.resolve() != ROOT / "public":
    copytree(ROOT / "public", output, dirs_exist_ok=True)
copyfile(ROOT / "catalog.json", output / "catalog.json")
rules = {"blocked": BLOCKED.pattern, "procedure": PROCEDURE.pattern,
         "patterns": {key: [rule.pattern for rule in rules] for key, rules in PATTERNS.items()}}
(output / "rules.json").write_text(json.dumps(rules, ensure_ascii=False), encoding="utf-8")
