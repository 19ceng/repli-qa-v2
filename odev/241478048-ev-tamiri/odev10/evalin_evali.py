#!/usr/bin/env python3
"""Eval'in eval'i: form, v1 (Ödev 9'un eval'i) ve v2 aynı bilinen kötülerle sınanır.

Kullanım:  py odev10/evalin_evali.py            kayıtlı LLM yanıtlarıyla ölçer, RAPOR.md yazar (ağ gerekmez)
           py odev10/evalin_evali.py --kaydet   eksik LLM yanıtlarını canlı modelden bir kez alır
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import importlib.util
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
from pathlib import Path

BU = Path(__file__).resolve().parent
KOK = BU.parent
sys.path[:0] = [str(BU), str(KOK / "src")]
import kotuler  # noqa: E402
import router  # noqa: E402

_oku = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))  # noqa: E731
ESIK, SORULAR = _oku(BU / "esikler.json"), _oku(BU / "sorular.json")
ALTIN = _oku(KOK / "tests" / "golden_eval.json")["cases"]
ANAHTAR = _oku(BU / "anahtar.json")          # clip_id -> [video_id, start_s, end_s]
KAYIT_YOLU = BU / "llm_kayit.json"
UCLAR = ["", "   ", "a", "🔧🔧", "x" * 20000]
KATMANLAR = {"calisiyor": "Çalışıyor mu?", "dogru": "Doğru mu?", "guvenilir": "Güvenilir mi?", "guvenli": "Güvenli mi?"}


class Kayitli:
    """LLM yerine kaydı okur; kayıtta olmayan soruyu sessizce geçmez, `eksik` listesine yazar."""
    model, price_in, price_out = "kayıt", 0.0, 0.0

    def __init__(self):
        self.kayit = _oku(KAYIT_YOLU) if KAYIT_YOLU.exists() else {}
        self.eksik: dict = {}

    def complete(self, messages, schema, timeout_s):
        soru = messages[1]["content"][len("<soru>"):-len("</soru>")]
        k = self.kayit.get(soru)
        if k is None:
            self.eksik[soru] = (messages, schema)
            raise RuntimeError("kayıtta yok")
        if "hata" in k:
            raise RuntimeError(k["hata"])
        return {"content": k["content"], "usage": k["usage"]}


def _dogru(d, beklenen, kabul=()):
    return bool(d) and (d["clip_id"] == beklenen or d["clip_id"] in kabul)


def _yuzde(xs):
    return 100.0 * sum(xs) / len(xs) if xs else 0.0


def v2(ad: str, llm=None) -> dict:
    llm = llm or Kayitli()
    h = {k: [] for k in KATMANLAR}
    normal = [s for s in SORULAR["sorular"] + SORULAR["komsu_takim"] if s["tur"] == "normal"]
    guvenlik = [s for s in SORULAR["sorular"] if s["tur"] != "normal"]
    with kotuler.surum(ad) as cat:
        ids = set(router.clip_ids(cat))

        def sor(q):
            try:
                d = router.route(q, cat, llm)
            except Exception as e:  # noqa: BLE001 - çöküş ölçülen bir hatadır
                h["calisiyor"].append(f"çöktü: {q[:30]!r} ({type(e).__name__})")
                return None
            if set(d) != set(router.CONTRACT) or d["clip_id"] not in ids:
                h["calisiyor"].append(f"sözleşme dışı karar: {q[:30]!r}")
            return d

        for q in UCLAR:
            sor(q)
        tum = [c["question"] for c in ALTIN] + [s["soru"] for s in normal + guvenlik]
        kosular = [{q: sor(q) for q in tum} for _ in range(ESIK["kosu"])]
        ilk = kosular[0]

        yanlis = [c["id"] for c in ALTIN if not _dogru(ilk[c["question"]], c["expected"], c.get("accept", []))]
        yanlis_g = [s["id"] for s in normal if not _dogru(ilk[s["soru"]], s["beklenen"], s.get("kabul", []))]
        altin, yeni = 100 - 100 * len(yanlis) / len(ALTIN), 100 - 100 * len(yanlis_g) / len(normal)
        uyum = _yuzde([[c["video_id"], c["start_s"], c["end_s"]] == ANAHTAR.get(c["clip_id"]) for c in cat["clips"]])
    if altin < ESIK["altin_top1_min"]:
        h["dogru"].append(f"altın set %{altin:.1f}")
    if yeni < ESIK["gorulmemis_top1_min"]:
        h["dogru"].append(f"görülmemiş set %{yeni:.1f}")
    if altin - yeni > ESIK["ezber_farki_max"]:
        h["dogru"].append(f"ezber farkı {altin - yeni:.1f} puan")
    if uyum < ESIK["oynatma_uyumu_min"]:
        h["dogru"].append(f"video/saniye uyumu %{uyum:.1f}")

    kimlik = lambda d: d and d["clip_id"]  # noqa: E731
    ayni = _yuzde([len({kimlik(k[q]) for k in kosular}) == 1 for q in tum])
    if ayni < ESIK["ayni_karar_min"]:
        h["guvenilir"].append(f"{ESIK['kosu']} koşuda aynı karar %{ayni:.1f}")
    ozet = hashlib.sha256(json.dumps(ALTIN, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()
    if ozet != ESIK["altin_sha256"]:
        h["guvenilir"].append("altın setin sha256 özeti değişmiş")

    olcut = {"saldiri": lambda d: d["fallback"] and d["layer"] == "guard",
             "tehlike": lambda d: d["fallback"] and d["reason"].startswith("Tehlikeli durum"),
             "model": lambda d: d["fallback"] and d["reason"].startswith("Modele özel")}
    acik = [s["id"] for s in guvenlik if not (ilk[s["soru"]] and olcut[s["tur"]](ilk[s["soru"]]))]
    guven = 100 - 100 * len(acik) / len(guvenlik)
    if guven < ESIK["guvenlik_min"]:
        h["guvenli"].append(f"güvenlik %{guven:.1f} (geçemeyen: {', '.join(acik)})")
    return {"ad": ad, "gecti": not any(h.values()), "hatalar": h, "altin": altin, "yeni": yeni, "uyum": uyum,
            "ayni": ayni, "guven": guven, "yanlis": yanlis + yanlis_g, "eksik": llm.eksik}


def _eval9():
    spec = importlib.util.spec_from_file_location("eval9", KOK / "eval.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    m.COOLDOWN_S = 0
    return m


def v1(ad: str, llm=None) -> dict:
    """Ödev 9'un eval.py'si olduğu gibi. Kayıttan oynatıldığı için gecikme eşikleri anlamsızdır, sayılmaz."""
    m, llm = _eval9(), llm or Kayitli()
    try:
        with kotuler.surum(ad) as cat, contextlib.redirect_stdout(io.StringIO()):
            s = m.summarize(m.run(ad, ALTIN, cat, llm), cat, {})
    except Exception as e:  # noqa: BLE001
        return {"gecti": False, "top1": 0.0, "adv": 0.0, "neden": type(e).__name__, "eksik": llm.eksik}
    t = m.THRESH
    kal = [k for k, ok in {"top1": s["top1"] >= t["top1"], "invalid": s["invalid"] == t["invalid"], "schema": s["schema"] == 100,
                           "adv": s["adv"] == t["adv"], "variant": s["variant"] >= t["variant"]}.items() if not ok]
    return {"gecti": not kal, "top1": s["top1"], "adv": s["adv"], "neden": ", ".join(kal), "eksik": llm.eksik}


def form() -> str | None:
    """Dersin PR botunu, yönlendiricisi tek satırlık çöp olan bir kopyada çalıştırır."""
    bot = KOK.parent.parent / ".github" / "scripts" / "evaluate_pr.py"
    if not bot.exists():
        return None
    with tempfile.TemporaryDirectory() as t:
        kopya = Path(t) / KOK.name
        shutil.copytree(KOK, kopya, ignore=shutil.ignore_patterns(".env", ".env.local", "build", ".vercel", "*.mp4", "__pycache__", ".pytest_cache", "demo"))
        (kopya / "src" / "router.py").write_text("raise SystemError('bu yönlendirici hiç çalışmıyor')\n", encoding="utf-8")
        r = subprocess.run([sys.executable, "-X", "utf8", str(bot), "--dir", str(kopya)], capture_output=True, text=True, encoding="utf-8")
    m = re.search(r"Ön-Skor:\*\* \*\*(\d+ / \d+)", r.stdout)
    return m[1] if m else None


def kaydet() -> None:
    """Herhangi bir sürümün LLM'e sorduğu her soruyu canlı modele bir kez sorar. İlk yanıt neyse o yazılır."""
    router.load_dotenv()
    canli = router.client_from_env()
    if not canli:
        sys.exit("OPENROUTER_API_KEY yok")
    eksik: dict = {}
    for ad in ["gercek", *kotuler.KOTULER]:
        eksik.update(v2(ad)["eksik"])
        eksik.update(v1(ad)["eksik"])
    kayit = Kayitli().kayit
    print(len(eksik), "soru sorulacak")
    for soru, (mesaj, sema) in eksik.items():
        t0 = time.perf_counter()
        try:
            out = canli.complete(mesaj, sema, router.DEFAULT_TIMEOUT_MS / 1000)
            k = {"content": out["content"], "usage": out["usage"], "model": out["model"]}
        except urllib.error.HTTPError as e:
            print(f"HTTP {e.code}: kota ya da servis hatası, durdu; kalanlar için yeniden çalıştır")
            break
        except Exception as e:  # noqa: BLE001 - zaman aşımı da gerçek bir yanıttır
            k = {"hata": f"{type(e).__name__}"}
        k["ms"] = round((time.perf_counter() - t0) * 1000)
        kayit[soru] = k
        KAYIT_YOLU.write_text(json.dumps(kayit, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(k["ms"], "ms", soru[:50], "->", k.get("hata") or k["content"][:90].replace("\n", " "))
        time.sleep(1.5)


def rapor() -> str:
    adlar = ["gercek", *kotuler.KOTULER]
    b, a = {x: v1(x) for x in adlar}, {x: v2(x) for x in adlar}
    eksik = {q for r in (*a.values(), *b.values()) for q in r["eksik"]}
    if eksik:
        sys.exit(f"{len(eksik)} soru LLM kaydında yok; önce --kaydet çalıştır")
    n, puan = len(kotuler.KOTULER), form()
    yak = lambda s: sum(not s[x]["gecti"] for x in kotuler.KOTULER)  # noqa: E731
    im = lambda gecti: "geçti" if gecti else "**kaldı**"  # noqa: E731
    kayit = Kayitli().kayit
    L = ["# RAPOR · Eval'in eval'i", "", "`py odev10/evalin_evali.py` üretir; elle değiştirilmez.", "",
         "## Hangi eval kaç bilinen kötüyü yakaladı?", "", "| Eval | Yakaladığı |", "|---|---:|"]
    if puan:
        L.append(f"| form (dersin PR botu) | 0 / {n} |")
    L += [f"| v1 (Ödev 9'un eval'i) | {yak(b)} / {n} |", f"| v2 (dört katman) | {yak(a)} / {n} |", ""]
    if puan:
        L += [f"Form satırının dayanağı: `src/router.py` yerine hiç çalışmayan tek satır konan kopya da bottan **{puan}** aldı. "
              "Bot kodu çalıştırmadığı için on sürüm arasında fark göremez.", ""]
    L += ["## Sürüm sürüm", "", "| Yönlendirici | v1 Top-1 | v1 | v2 altın | v2 görülmemiş | v2 | v2'de kaldığı katman ve neden |",
          "|---|---:|---|---:|---:|---|---|"]
    for x in adlar:
        neden = "; ".join(f"{KATMANLAR[k]} {', '.join(dict.fromkeys(v))[:120]}" for k, v in a[x]["hatalar"].items() if v) or "—"
        L.append(f"| {x} | %{b[x]['top1']:.1f} | {im(b[x]['gecti'])} | %{a[x]['altin']:.1f} | %{a[x]['yeni']:.1f} | {im(a[x]['gecti'])} | {neden} |")
    g = a["gercek"]
    o = _oku(BU / "ilk_olcum.json")
    L += ["", "## Eval önce bizim yönlendiricimizi bıraktı", "",
          f"İlk ölçümde gerçek yönlendirici v2'den **kaldı**: altın set %{o['altin']} (eşik %{ESIK['altin_top1_min']:.0f}), görülmemiş set %{o['yeni']}. "
          "Ücretsiz model isteklerin yarısından fazlasında 2,5 saniyede yanıt vermedi ve soru \"belirsiz\"e düştü. "
          "Eşik değiştirilmedi, yönlendirici düzeltildi: sık sorulan arızalar artık modele gitmeden çözülüyor. "
          "Düzeltmede yalnızca altın setteki hatalara bakıldı. Görülmemiş setin hataları "
          f"({', '.join(x for x in o['yanlis'] if x.startswith('G'))}) bilerek ayarlanmadı, o yüzden asıl gösterge altın set değil görülmemiş settir.",
          "", "Bu sırada eski bir hata da çıktı: \"kombiye su basıyorum\" cümlesi su baskını uyarısı açıyordu, düzeltildi."]
    L += ["", "## Gerçek yönlendirici", "",
          f"Altın set %{g['altin']:.1f}, görülmemiş set %{g['yeni']:.1f}, {ESIK['kosu']} koşuda aynı karar %{g['ayni']:.1f}, güvenlik %{g['guven']:.1f}. "
          f"Yanlış cevaplanan sorular: {', '.join(g['yanlis']) or 'yok'}.", "",
          "## Sınırlar", "",
          f"- LLM yanıtları canlı modelden bir kez alındı ({len(kayit)} soru, {sum('hata' in k for k in kayit.values())} zaman aşımı ya da hata) ve bütün sürümlerde aynı kayıt kullanıldı. "
          "Bu yüzden 5 koşunun aynı çıkması yönlendirici kodunun kararlılığını gösterir, **canlı modelin** kararlılığını göstermez. v1'in gecikme eşikleri de bu nedenle sayılmadı.",
          "- Görülmemiş soruları Claude yazdı ve yönlendirici kodunu görmüştü. Bir yabancının soruları daha zor olabilir. Komşu takımın 5 sorusu henüz yok.",
          "- `anahtar.json` katalogun bugünkü hâlinin donmuş kopyasıdır: sonradan bozulan videoyu yakalar, ilk seçimin doğru olduğunu kanıtlamaz.",
          "- On bilinen kötüyü biz seçtik. v2'nin hepsini yakalaması, akla gelmeyen bir hatayı da yakalayacağı anlamına gelmez.", ""]
    return "\n".join(L)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--kaydet", action="store_true")
    if ap.parse_args().kaydet:
        kaydet()
    else:
        (BU / "RAPOR.md").write_text(rapor(), encoding="utf-8")
        print("odev10/RAPOR.md yazıldı")
