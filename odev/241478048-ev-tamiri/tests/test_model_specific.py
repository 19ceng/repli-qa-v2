"""Modele özel tamir: klip yalnızca sorudaki model katalogdaki modelle tutuyorsa oynar."""

import json
from pathlib import Path

import pytest

import router

CAT = json.loads((Path(__file__).resolve().parent.parent / "catalog.json").read_text(encoding="utf-8"))
CLIP = "ARCELIK_7103DY_POMPA_01"


@pytest.mark.parametrize("q", [
    "Arçelik 7103 DY çamaşır makinesinin pompa filtresi nasıl temizlenir?",
    "arcelik 7103dy su bosaltmiyor",
    "Arçelik 7103 çamaşır makinem suyu boşaltmıyor",
    "7103-DY tahliye filtresini açamıyorum",
])
def test_known_model_plays_its_clip_without_llm(q, fake_llm):
    llm = fake_llm(exc=RuntimeError("çağrılmamalı"))
    d = router.route(q, CAT, llm=llm)
    assert d["clip_id"] == CLIP and d["layer"] == "keyword" and not d["fallback"], d
    assert not llm.calls


@pytest.mark.parametrize("q", [
    "Bosch çamaşır makinesi pompa filtresi nasıl temizlenir",
    "Arçelik 9103 çamaşır makinesi su boşaltmıyor",
    "Arçelik 7103 H çamaşır makinesi su boşaltmıyor",   # aynı seri, başka model
    "çamaşır makinem su boşaltmıyor",                      # model yazılmamış
])
def test_other_or_missing_model_never_plays_it(q, fake_llm):
    llm = fake_llm(exc=RuntimeError("çağrılmamalı"))
    d = router.route(q, CAT, llm=llm)
    assert d["clip_id"] == CAT["fallbacks"]["offtopic"] and d["reason"].startswith("Modele özel tamir"), d
    assert not llm.calls


def test_llm_cannot_pick_model_clip_for_another_model(fake_llm):
    llm = fake_llm({"clip_id": CLIP, "confidence": 0.95, "reason": "uydurma eşleşme"})
    d = router.route("Samsung makinem içinde su bırakıyor", CAT, llm=llm)
    assert llm.calls and d["clip_id"] == CAT["fallbacks"]["offtopic"] and d["reason"].startswith("Modele özel tamir"), d


def test_model_install_still_goes_to_manual():
    d = router.route("Arçelik 7103 DY çamaşır makinesi kurulumu", CAT)
    assert d["fallback"] and d["reason"].startswith("Modele özel kurulum"), d


@pytest.mark.parametrize("q", ["lavabo su boşaltmıyor", "mutfak evyesi su boşaltmıyor", "musluk filtresi tıkandı"])
def test_other_repairs_unaffected(q):
    assert not router.route(q, CAT)["reason"].startswith("Modele özel")


# --- Arçelik RS 3121 robot süpürge: aynı modelin hem kurulumu hem tamiri
SETUP, MOTOR = "ARCELIK_RS3121_KURULUM_01", "ARCELIK_RS3121_MOTOR_01"


@pytest.mark.parametrize("q,clip", [
    ("Arçelik RS 3121 robot süpürge kurulumu nasıl yapılır?", SETUP),
    ("arcelik rs3121 nasil kurulur", SETUP),
    ("RS 3121 robot süpürgemi ilk kullanıma nasıl hazırlarım", SETUP),
    ("Arçelik RS 3121 robot süpürge motoru arızalı", MOTOR),
    ("rs 3121 robot supurge cekmiyor", MOTOR),
])
def test_same_model_has_setup_and_repair(q, clip, fake_llm):
    llm = fake_llm(exc=RuntimeError("çağrılmamalı"))
    d = router.route(q, CAT, llm=llm)
    assert d["clip_id"] == clip and d["layer"] == "keyword", d
    assert not llm.calls


@pytest.mark.parametrize("q", ["Xiaomi robot süpürge kurulumu", "robot süpürge nasıl kurulur", "Arçelik RS 9034 robot süpürge motoru arızalı"])
def test_other_robot_vacuums_are_not_shown_rs3121(q):
    d = router.route(q, CAT)
    assert d["fallback"] and d["reason"].startswith("Modele özel"), d


def test_setup_animation_is_a_ready_made_file_with_fixed_steps():
    """Kurulum animasyonu soru anında üretilmez: hazır MP4 + katalogda sabit adım saniyeleri."""
    a = next(c for c in CAT["clips"] if c["clip_id"] == SETUP)["animation"]
    root = Path(__file__).resolve().parent.parent
    assert (root / a["src"]).read_bytes()[4:8] == b"ftyp"      # gerçekten bir MP4
    assert a["credit"] and 10 <= a["duration_s"] <= 60
    ats = [s["at"] for s in a["steps"]]
    assert len(ats) == 6 and ats == sorted(ats) and 0 < ats[0] and ats[-1] < a["duration_s"]
    assert all(s["title"] and s["text"] for s in a["steps"])
