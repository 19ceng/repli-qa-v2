"""Bariz konu dışı sorular LLM'e gitmeden guard'da yakalanır (ücretsiz model 429 verse de)."""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from src import router as r

CAT = json.loads((pathlib.Path(__file__).resolve().parents[1] / "catalog.json").read_text(encoding="utf-8"))


def g(q):
    return r.guard(r.normalize(q), CAT)


def test_offtopic_caught():
    for q, kind in [("bana kek tarifi ver", "yemek"), ("Ekmek nasıl yapılır?", "yemek"),
                    ("dünkü maçı kim kazandı", "spor"), ("başım ağrıyor ne içeyim", "saglik"),
                    ("matematik ödevimi çöz", "ders"), ("yarın hava durumu nasıl", "hava")]:
        clip, reason = g(q)
        assert clip == CAT["fallbacks"]["offtopic"] and reason.startswith(f"Konu dışı ({kind})"), q


def test_home_repair_not_offtopic():
    for q in ["duvara macun çektim çatladı", "musluk damlatıyor", "fırın ısıtmıyor",
              "mutfakta lavabo tıkandı", "sigorta atıyor"]:
        res = g(q)
        assert not (res and res[1].startswith("Konu dışı")), q


def test_model_specific_install_redirected():
    for q in ["gardırop nasıl kurulur", "IKEA dolabını monte edemiyorum", "klima montajı nasıl yapılır",
              "bulaşık makinesi kurulumu"]:
        clip, reason = g(q)
        assert clip == CAT["fallbacks"]["offtopic"] and reason.startswith("Modele özel kurulum"), q


def test_repair_and_catalog_installs_not_redirected():
    for q in ["dolap kapağı sarkıyor", "dolap menteşesi gevşedi", "priz montajı", "avize montajı",
              "kurutma makinesi ısıtmıyor",
              "çamaşır makinesi kurulumu sonrası su kaçırıyor", "klimayı kurdum çalışmıyor", "masa lambası montajı"]:
        res = g(q)
        assert not (res and res[1].startswith("Modele özel")), q
