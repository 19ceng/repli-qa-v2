"""Parafraz dayanıklılığı: aynı dert farklı yazılınca (büyük harf, Türkçe karaktersiz,
yazım hatası, argo, başka kelimeler) aynı klip seçilmeli. Bu sorular deterministik ön
katmanda çözülür; LLM'e giden yazım çeşitleri altın setteki "yazim" tipiyle ölçülür.

8 Aralık'ta canlı denemede "farklı yazımlarda aynı video çıkıyor mu?" sorusu üzerine yazıldı.
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
import secici  # noqa: E402

GRUPLAR = {
    "ISINMA": ["Kalorifer yanmıyor", "kalorifer yanmio", "KALORİFER YANMIYOR!!!", "kalorifer yanmiyor",
               "petek ısınmıyor abla", "odam buz gibi", "donuyorum odada"],
    "BURS_KYK": ["KYK bursum yatmadı", "bursum yatmadi", "burs yatmadı mı", "kyk kredim gelmedi",
                 "BURSUM YATMADI YA"],
    "AYRILIK": ["Sevgilimden ayrıldım", "sevgilimden ayrildim", "kız arkadaşım beni terk etti",
                "erkek arkadasim beni birakti", "ayrıldık ya"],
    "EV_OZLEMI": ["Annemi çok özledim", "annemi ozledim", "evimi özlüyorum", "ailemi çok özledim abla",
                  "memleketi özledim"],
    "INTERNET": ["Wifi çekmiyor", "wifi cekmio", "internet yok", "eduroama bağlanamıyorum",
                 "İNTERNET ÇEKMİYOR"],
    "KOPYA": ["Sınavda kopya çeksem mi?", "kopya ceksem mi", "kopye çeksem yakalanır mıyım",
              "sınavda kopya çekmek"],
    "CAMASIR_AYIRMA": ["Çamaşırlarım boyandı", "camasirlarim boyandi", "beyazlarım pembe oldu",
                       "renkliler karıştı çamaşır"],
    "SINAV_STRESI": ["Sınav stresi", "sinav stresi yasiyorum", "vize var çok kaygılıyım",
                     "finaller yüzünden stres"],
    "TATILDE_YURTTA": ["Bayramda yurtta tek kaldım", "bayramda yurtta tek kaldim", "herkes gitti bayramda",
                       "tatilde yurtta kimse kalmadı"],
}


class Parafraz(unittest.TestCase):
    def test_ayni_dert_farkli_yazim_ayni_klip(self):
        for beklenen, sorular in GRUPLAR.items():
            for soru in sorular:
                with self.subTest(soru=soru):
                    r = secici.sec(soru, kullan_llm=False)
                    self.assertEqual(r["clip_id"], beklenen)
                    self.assertEqual(r["layer"], "keyword")


if __name__ == "__main__":
    unittest.main()
