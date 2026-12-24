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
