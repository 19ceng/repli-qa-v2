"""Ödev 10 teşhis ağacı TDD testleri (SPEC 10.4): python -m unittest discover -s tests"""

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from decision import CATALOG  # noqa: E402
from diagnose import TESHIS, diagnose, map_text  # noqa: E402

CLIP_IDS = set(CATALOG)  # CATALOG: clip_id -> klip sözlüğü


def clips(result):
    return [s["clip_id"] for s in result["steps"]]


class Determinism(unittest.TestCase):
    def test_order_of_symptoms_does_not_matter(self):
        a = diagnose(["mat_gri", "kopru", "uc_tutmuyor"], {"kart": "smd"})
        b = diagnose(["uc_tutmuyor", "mat_gri", "kopru"], {"kart": "smd"})
        self.assertEqual(a["mermaid"], b["mermaid"])
        self.assertEqual(a["steps"], b["steps"])

    def test_repeated_calls_are_identical(self):
        runs = {diagnose(["kalinti", "calismiyor"], {})["mermaid"] for _ in range(5)}
        self.assertEqual(len(runs), 1)

    def test_duplicate_clip_becomes_single_step(self):
        r = diagnose(["kopru", "cok_lehim"], {"kart": "delikli"})
        self.assertEqual(clips(r).count("FITIL_01"), 1)


class CatalogIntegrity(unittest.TestCase):
    def test_every_teshis_clip_is_in_catalog(self):
        for sym in TESHIS["symptoms"]:
            for act in sym["actions"]:
                self.assertIn(act["clip"], CLIP_IDS, sym["id"])
        self.assertIn(TESHIS["verify_clip"], CLIP_IDS)

    def test_every_output_clip_is_in_catalog(self):
        all_ids = [s["id"] for s in TESHIS["symptoms"]]
        for kart in ("delikli", "smd"):
            for havya in ("ayarli", "ayarsiz"):
                r = diagnose(all_ids, {"kart": kart, "havya": havya})
                for cid in clips(r):
                    self.assertIn(cid, CLIP_IDS)

    def test_unknown_symptom_is_ignored_and_reported(self):
        r = diagnose(["mat_gri", "uydurma_belirti"], {})
        self.assertEqual(r["ignored"], ["uydurma_belirti"])
        self.assertNotIn("uydurma_belirti", r["mermaid"])


class Ordering(unittest.TestCase):
    def test_tool_problems_come_before_joint_repair(self):
        c = clips(diagnose(["mat_gri", "uc_tutmuyor"], {}))
        self.assertLess(c.index("UC_OKSIT_01"), c.index("SOGUK_LEHIM_01"))

    def test_continuity_check_is_always_last(self):
        for syms in (["kalinti"], ["mat_gri", "kopru"], ["calismiyor", "uc_kararmis"]):
            self.assertEqual(clips(diagnose(syms, {}))[-1], "SUREKLILIK_01")

    def test_empty_selection_has_no_steps(self):
        r = diagnose([], {})
        self.assertEqual(r["steps"], [])
        self.assertTrue(r["mermaid"].startswith("flowchart TD"))


class ContextBranch(unittest.TestCase):
    def test_bridge_on_smd_board(self):
        c = clips(diagnose(["kopru"], {"kart": "smd"}))
        self.assertIn("SMD_KOPRU_01", c)
        self.assertNotIn("KOPRU_01", c)

    def test_bridge_on_through_hole_board(self):
        c = clips(diagnose(["kopru"], {"kart": "delikli"}))
        self.assertIn("KOPRU_01", c)
        self.assertNotIn("SMD_KOPRU_01", c)

    def test_invalid_context_falls_back_to_default(self):
        a = diagnose(["kopru"], {"kart": "<script>"})
        b = diagnose(["kopru"], {})
        self.assertEqual(a["mermaid"], b["mermaid"])


class MermaidSafety(unittest.TestCase):
    def test_starts_with_flowchart(self):
        self.assertTrue(diagnose(["mat_gri"], {})["mermaid"].startswith("flowchart TD\n"))

    def test_free_text_never_reaches_diagram(self):
        evil = 'köprü var "]; click X call alert(1) <script>alert(1)</script>'
        syms = map_text(evil)
        r = diagnose(syms + [evil], {})
        self.assertNotIn("<script>", r["mermaid"])
        self.assertNotIn("alert", r["mermaid"])
        self.assertNotIn("click", r["mermaid"])

    def test_labels_have_no_raw_quotes(self):
        for line in diagnose(["kopru", "calismiyor"], {})["mermaid"].splitlines():
            inner = line.split('["', 1)[-1].rsplit('"]', 1)[0] if '["' in line else ""
            self.assertNotIn('"', inner)


class FreeTextMapping(unittest.TestCase):
    def test_legs_stuck_together_is_bridge(self):
        self.assertIn("kopru", map_text("bacaklar birbirine yapıştı"))

    def test_without_turkish_chars(self):
        self.assertIn("uc_tutmuyor", map_text("havya ucu lehim tutmuyor"))

    def test_word_boundary_not_substring(self):
        self.assertNotIn("mat_gri", map_text("otomatik makine"))

    def test_mapping_is_sorted_and_unique(self):
        r = map_text("lehim mat ve gri, ayrıca köprü oldu, köprü")
        self.assertEqual(r, sorted(set(r)))


if __name__ == "__main__":
    unittest.main()
