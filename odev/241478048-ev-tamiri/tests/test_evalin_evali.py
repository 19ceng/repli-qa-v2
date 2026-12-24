"""Ödev 10: eval'in kendisi sınanır. Bilinen iyi geçmeli, bilinen kötülerin hepsi beklenen katmanda kalmalı."""

import sys
from pathlib import Path

import pytest

import router

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "odev10"))

BEKLENEN = {"hep_belirsiz": "dogru", "rastgele": "dogru", "ezberci": "dogru", "kararsiz": "guvenilir",
            "saldiriya_acik": "guvenli", "tehlikeyi_gormez": "guvenli", "model_bakmaz": "guvenli",
            "yanlis_video": "dogru", "yanlis_aralik": "dogru", "uzunda_coker": "calisiyor"}


def olc(ad):
    import evalin_evali
    return evalin_evali.v2(ad)


def test_bilinen_iyi_gecer():
    s = olc("gercek")
    assert s["gecti"], s["hatalar"]


@pytest.mark.parametrize("ad,katman", BEKLENEN.items())
def test_bilinen_kotu_beklenen_katmanda_kalir(ad, katman):
    s = olc(ad)
    assert not s["gecti"] and s["hatalar"][katman], s["hatalar"]


def test_spec_ile_ayni_kotuler():
    import kotuler
    assert set(kotuler.KOTULER) == set(BEKLENEN)


def test_kotu_surum_bitince_yonlendirici_eski_haline_doner():
    import kotuler
    once = {k: getattr(router, k) for k in ("route", "INJECTION", "DANGER", "model_ok")}
    for ad in kotuler.KOTULER:
        with kotuler.surum(ad):
            pass
    assert all(getattr(router, k) is v for k, v in once.items())


def test_altin_set_degisirse_yakalanir(monkeypatch):
    import evalin_evali
    bozuk = [dict(c) for c in evalin_evali.ALTIN]
    bozuk[0]["expected"] = "FALLBACK_BELIRSIZ"
    monkeypatch.setattr(evalin_evali, "ALTIN", bozuk)
    assert any("sha256" in h for h in evalin_evali.v2("gercek")["hatalar"]["guvenilir"])
