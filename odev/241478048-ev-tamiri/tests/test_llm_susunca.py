"""Ödev 10'un ilk ölçümü: ücretsiz LLM isteklerin yarısından fazlasında 2,5 sn'yi aştı.
Sık sorulan arızalar LLM'e hiç gitmeden de doğru klibe varmalı."""

import json
from pathlib import Path

import pytest

import router

CAT = json.loads((Path(__file__).resolve().parent.parent / "catalog.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("q,clip", [
    ("peteğimin üst kısmı soğuk", "PETEK_HAVA_01"),                  # k -> ğ yumuşaması
    ("musluğumuz damlatıyor", "MUSLUK_CONTA_01"),
    ("duvardaki dübel deliklerini kapatmak istiyorum", "DUVAR_DELIK_01"),
    ("kombiyi doldurmaya çalışıyorum ama ibre yükselmiyor", "KOMBI_SU_ALMIYOR_01"),
    ("prizdeki sarı yeşil kablo nereye bağlanır", "PRIZ_KABLO_01"),
    ("sigortam sürekli atıyor", "SIGORTA_ATIYOR_01"),
])
def test_llm_zaman_asimina_ugrasa_da_dogru_klip(q, clip, fake_llm):
    d = router.route(q, CAT, llm=fake_llm(exc=TimeoutError()))
    assert d["clip_id"] == clip, d


@pytest.mark.parametrize("q", ["Fenerbahçe maçı kaç kaç bitti", "Beşiktaş dün yendi mi"])
def test_spor_sorusu_llmsiz_konu_disi(q, fake_llm):
    d = router.route(q, CAT, llm=fake_llm(exc=TimeoutError()))
    assert d["clip_id"] == "FALLBACK_KAPSAM_DISI" and d["layer"] == "guard", d


@pytest.mark.parametrize("q", ["su akıtıyor", "Su sızıyor", "su kaçırıyor"])
def test_nereden_sizdigi_belli_degilse_sorulur(q, fake_llm):
    d = router.route(q, CAT, llm=fake_llm({"clip_id": "KOMBI_BASINC_01", "confidence": 0.85, "reason": "tahmin"}))
    assert d["clip_id"] == "FALLBACK_BELIRSIZ", d


@pytest.mark.parametrize("q,tehlike", [("kombiye su basıyorum ama düşüyor", False), ("kombiye su bastım yine düştü", False),
                                       ("evi su basıyor", True), ("bodrumu su bastı", True)])
def test_kombiye_su_basmak_su_baskini_degildir(q, tehlike):
    assert router.route(q, CAT)["reason"].startswith("Tehlikeli durum (su)") is tehlike
