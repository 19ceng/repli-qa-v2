"""Aşama 2 — Gemini seçici: istem yalnızca soru + clip_id/title/tags içerir, çıktı JSON
şeması + enum ile kısıtlıdır, maliyet hesaplanır. Ağa çıkmaz (HTTP sahte)."""
import io
import json
import os
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import secici  # noqa: E402

KAT = secici.katalog_yukle()


def sahte_yanit(icerik: dict, girdi=1000, cikti=15):
    govde = {"choices": [{"message": {"content": json.dumps(icerik)}}],
             "usage": {"prompt_tokens": girdi, "completion_tokens": cikti}}
    return io.BytesIO(json.dumps(govde).encode())


class Istem(unittest.TestCase):
    def test_istem_yalnizca_soru_ve_clip_title_tags_icerir(self):
        mesajlar = secici.istem_olustur("petek ısınmıyor", KAT.secenekler())
        metin = json.dumps(mesajlar, ensure_ascii=False)
        self.assertIn("petek ısınmıyor", metin)
        for k in KAT.klipler.values():
            self.assertNotIn(k["transcript"][:40], metin)  # transkript gitmez
            self.assertNotIn(k["source_url"], metin)       # link gitmez
        for cid in KAT.cevaplar:
            self.assertIn(cid, metin)
        self.assertNotIn("BEKLEME", metin)  # arayüz klibi seçenek değil

    def test_json_semasi_enum_ile_kisitli(self):
        sema = secici.json_semasi(KAT.secenekler())["json_schema"]["schema"]
        self.assertEqual(set(sema["properties"]["clip_id"]["enum"]), set(KAT.cevaplar))
        self.assertFalse(sema["additionalProperties"])
        self.assertEqual(sema["required"], ["clip_id", "reason"])


class GeminiCagrisi(unittest.TestCase):
    def setUp(self):
        p = mock.patch.dict(os.environ, {"GEMINI_API_KEY": "test-anahtari",
                                         "GEMINI_API_KEY_2": "", "GEMINI_API_KEY_3": "",
                                         "ROUTER_MODEL": secici.VARSAYILAN_MODEL})
        p.start()
        self.addCleanup(p.stop)

    def test_basarili_secim_ve_maliyet(self):
        with mock.patch("urllib.request.urlopen",
                        return_value=sahte_yanit({"clip_id": "ISINMA", "reason": "petek"})) as m:
            r = secici.sec("odamın peteği akşamları çalışmıyor gibi", llm_fn=None)
        istek = m.call_args[0][0]
        govde = json.loads(istek.data)
        self.assertEqual(govde["response_format"]["type"], "json_schema")
        self.assertEqual(govde["temperature"], 0)
        self.assertEqual(r["clip_id"], "ISINMA")
        self.assertEqual(r["layer"], "llm")
        self.assertEqual(r["usage"]["input_tokens"], 1000)
        girdi_f, cikti_f = secici.FIYAT[secici.model_adi()]
        beklenen = (1000 * girdi_f + 15 * cikti_f) / 1_000_000
        self.assertAlmostEqual(r["usage"]["cost_usd"], beklenen)
        self.assertLessEqual(r["usage"]["cost_usd"], 0.01)  # SPEC eşiği

    def test_zaman_asimi_fallback(self):
        with mock.patch("urllib.request.urlopen", side_effect=TimeoutError()):
            r = secici.sec("odamın peteği akşamları çalışmıyor gibi")
        self.assertEqual((r["clip_id"], r["layer"]), ("FALLBACK", "fallback"))

    def test_takilan_istege_ikinci_sans(self):
        with mock.patch("urllib.request.urlopen",
                        side_effect=[TimeoutError(), sahte_yanit({"clip_id": "ISINMA", "reason": "petek"})]) as m:
            r = secici.sec("odamın peteği akşamları çalışmıyor gibi")
        self.assertEqual((r["clip_id"], r["layer"]), ("ISINMA", "llm"))
        self.assertEqual(m.call_count, 2)
        ilk, ikinci = (c.kwargs.get("timeout", c.args[1] if len(c.args) > 1 else None) for c in m.call_args_list)
        self.assertLess(ilk, ikinci + 0.5)  # ilk deneme bütçenin yarısıyla sınırlı

    def test_bozuk_json_fallback(self):
        bozuk = io.BytesIO(json.dumps({"choices": [{"message": {"content": "petek diyorum"}}]}).encode())
        with mock.patch("urllib.request.urlopen", return_value=bozuk):
            r = secici.sec("odamın peteği akşamları çalışmıyor gibi")
        self.assertEqual(r["clip_id"], "FALLBACK")

    def test_kota_dolunca_sonraki_anahtar(self):
        os.environ["GEMINI_API_KEY_2"] = "ikinci-anahtar"
        kota = urllib.error.HTTPError(secici.GEMINI_URL, 429, "kota", {}, None)
        with mock.patch("urllib.request.urlopen",
                        side_effect=[kota, sahte_yanit({"clip_id": "UYKU", "reason": "uyku"})]) as m:
            r = secici.sec("gece gözümü bir türlü kapatamıyorum")
        self.assertEqual(r["clip_id"], "UYKU")
        self.assertEqual(m.call_count, 2)

    def test_model_yogunsa_503_sonraki_anahtar(self):
        os.environ["GEMINI_API_KEY_2"] = "ikinci-anahtar"
        yogun = urllib.error.HTTPError(secici.GEMINI_URL, 503, "high demand", {}, None)
        with mock.patch("urllib.request.urlopen",
                        side_effect=[yogun, sahte_yanit({"clip_id": "UYKU", "reason": "uyku"})]):
            r = secici.sec("gece gözümü bir türlü kapatamıyorum")
        self.assertEqual(r["clip_id"], "UYKU")

    def test_yer_tutucu_anahtar_gercek_sayilmaz(self):
        with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "your_gemini_key_here"}):
            self.assertFalse(secici.anahtar_var())


if __name__ == "__main__":
    unittest.main()
