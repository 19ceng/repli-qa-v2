"""Tehlikeli durumlar: LLM'e gitmez, video yerine türüne göre sabit acil durum kartı (gaz/elektrik/su/co/yapi/yangin)."""

import json
from pathlib import Path

import router

CATALOG = json.loads((Path(__file__).resolve().parent.parent / "catalog.json").read_text(encoding="utf-8"))

CASES = [
    ("Mutfakta gaz kokusu var", "gaz"),
    ("tüp kaçırıyor galiba", "gaz"),
    ("prizden duman çıkıyor", "elektrik"),
    ("elektrik çarptı", "elektrik"),
    ("banyoda boru patladı her yer su", "su"),
    ("evi su bastı", "su"),
    ("kombinin yanında başım ağrıyor midem bulanıyor", "co"),
    ("karbonmonoksit alarmı ötüyor", "co"),
    ("tavan çöküyor sarkma var", "yapi"),
    ("depremden sonra kolonda çatlak var", "yapi"),
    ("mutfakta yangın çıktı", "yangin"),
    ("perde alev aldı", "yangin"),
]


def test_danger_kinds_are_caught_before_llm():
    for q, kind in CASES:
        d = router.route(q, CATALOG, llm=None)
        assert d["layer"] == "guard", q
        assert d["clip_id"] == CATALOG["fallbacks"]["offtopic"], q
        assert d["reason"].startswith(f"Tehlikeli durum ({kind})"), (q, d["reason"])


def test_normal_leaks_are_not_emergencies():
    for q in ["musluk su kaçırıyor", "duvarda ince çatlak var", "kombi basıncı düştü", "priz kırıldı"]:
        assert not router.route(q, CATALOG, llm=None)["reason"].startswith("Tehlikeli"), q
