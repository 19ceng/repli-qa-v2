"""Ödev 10 Lehim Kliniği TDD testleri (SPEC 10.5, davranış 9-12)."""

import itertools
import re
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from diagnose import SYMPTOMS, TESHIS, diagnose  # noqa: E402

ALL = sorted(SYMPTOMS)
KARTS = ("delikli", "smd")


def task_lines(gantt: str) -> list[str]:
    return [ln for ln in gantt.splitlines() if re.search(r":\s*(crit,\s*)?t\d+,", ln)]


class Timeline(unittest.TestCase):
    def test_header_and_one_task_per_step(self):
        r = diagnose(["mat_gri", "kopru", "kalinti"], {"kart": "smd"})
        g = r["timeline"]
        self.assertTrue(g.startswith("gantt\n"))
        self.assertIn("dateFormat X", g)
        self.assertEqual(len(task_lines(g)), len(r["steps"]))

    def test_labels_have_no_separators(self):
        r = diagnose(ALL, {"kart": "delikli"})
        for ln in task_lines(r["timeline"]):
            label, _ = ln.split(":", 1)
            self.assertNotIn(";", label)
            self.assertNotIn("#", label)
            self.assertEqual(ln.count(":"), 1, ln)

    def test_high_risk_steps_are_crit(self):
        r = diagnose(["kopru"], {"kart": "smd"})
        lines = task_lines(r["timeline"])
        for st, ln in zip(r["steps"], lines):
            self.assertIn(f"t{st['n']},", ln)
            if "kopru" in st["symptoms"]:
                self.assertIn("crit", ln)
            else:
                self.assertNotIn("crit", ln)

    def test_low_risk_has_no_crit(self):
        self.assertNotIn("crit", diagnose(["uc_kararmis"], {})["timeline"])

    def test_empty_is_blank(self):
        self.assertEqual(diagnose([], {})["timeline"], "")


class Durations(unittest.TestCase):
    def test_summary_is_sum_of_steps(self):
        r = diagnose(["top_olmus", "sokulmuyor", "kalinti"], {})
        s = r["summary"]
        self.assertEqual(s["watch_s"], sum(st["watch_s"] for st in r["steps"]))
        self.assertEqual(s["hands_on_s"], sum(st["hands_on_s"] for st in r["steps"]))
        self.assertEqual(s["total_s"], s["watch_s"] + s["hands_on_s"])

    def test_step_durations(self):
        hands = {p["id"]: p["hands_on_s"] for p in TESHIS["phases"]}
        for st in diagnose(ALL, {})["steps"]:
            self.assertEqual(st["watch_s"], st["end_s"] - st["start_s"])
            self.assertGreater(st["watch_s"], 0)
            self.assertEqual(st["hands_on_s"], hands[st["phase"]])

    def test_empty_is_zero(self):
        s = diagnose([], {})["summary"]
        self.assertEqual((s["watch_s"], s["hands_on_s"], s["total_s"]), (0, 0, 0))


class Risk(unittest.TestCase):
    def risk(self, syms):
        return diagnose(syms, {})["summary"]["risk"]

    def test_empty(self):
        self.assertEqual(self.risk([]), {"score": 0, "level": "yok", "drivers": []})

    def test_pad_lift_is_critical(self):
        r = self.risk(["ped_kalkti"])
        self.assertEqual((r["score"], r["level"], r["drivers"]), (5, "kritik", ["ped_kalkti"]))

    def test_dark_tip_is_low(self):
        self.assertEqual(self.risk(["uc_kararmis"])["level"], "düşük")

    def test_three_symptoms_add_one(self):
        r = self.risk(["kalinti", "cok_lehim", "top_olmus"])
        self.assertEqual((r["score"], r["level"]), (4, "yüksek"))
        self.assertEqual(r["drivers"], ["top_olmus"])

    def test_capped_at_five(self):
        self.assertEqual(self.risk(ALL)["score"], 5)

    def test_drivers_sorted(self):
        r = self.risk(["kopru", "calismiyor"])
        self.assertEqual(r["drivers"], ["calismiyor", "kopru"])
        self.assertEqual(r["level"], "yüksek")


class JointSvg(unittest.TestCase):
    def parse(self, syms, kart):
        r = diagnose(syms, {"kart": kart})
        return r, ET.fromstring(r["joint_svg"])

    def test_valid_xml_for_every_single_symptom_and_all(self):
        for kart in KARTS:
            for subset in [[]] + [[s] for s in ALL] + [ALL]:
                with self.subTest(kart=kart, subset=subset):
                    _, root = self.parse(subset, kart)
                    self.assertTrue(root.tag.endswith("svg"))
                    self.assertEqual(root.get("data-kart"), kart)

    def test_valid_xml_for_pairs(self):
        for pair in itertools.combinations(ALL, 2):
            ET.fromstring(diagnose(list(pair), {"kart": "smd"})["joint_svg"])

    def test_defect_groups_match_selection(self):
        sel = ["kopru", "mat_gri", "pompa_cekmiyor", "uc_kararmis"]
        r, root = self.parse(sel, "smd")
        groups = [g for g in root.iter() if g.get("data-defect")]
        self.assertEqual(sorted(g.get("data-symptom") for g in groups), sorted(sel))
        first = {}
        for st in r["steps"]:
            for sid in st["symptoms"]:
                first.setdefault(sid, st["n"])
        for g in groups:
            sid = g.get("data-symptom")
            self.assertEqual(g.get("data-defect"), SYMPTOMS[sid]["defect"])
            self.assertEqual(g.get("data-step"), str(first[sid]))

    def test_permutation_invariant(self):
        self.assertEqual(diagnose(ALL, {})["joint_svg"], diagnose(list(reversed(ALL)), {})["joint_svg"])

    def test_healthy_when_empty(self):
        _, root = self.parse([], "delikli")
        self.assertEqual(root.get("data-state"), "healthy")
        self.assertFalse([g for g in root.iter() if g.get("data-defect")])

    def test_no_script_or_handlers(self):
        svg = diagnose(ALL + ["<script>alert(1)</script>"], {"kart": "smd"})["joint_svg"]
        self.assertNotIn("script", svg.lower())
        root = ET.fromstring(svg)
        for el in root.iter():
            for attr in el.attrib:
                self.assertFalse(attr.lower().startswith("on"), attr)
                self.assertNotIn("href", attr.lower())


if __name__ == "__main__":
    unittest.main()
