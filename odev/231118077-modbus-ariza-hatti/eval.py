#!/usr/bin/env python3
"""Eval koşucusu → eval_report.md   (tek komut: python3 eval.py)

Aynı altın set ve holdout üzerinde iki yönlendiriciyi kıyaslar (bonus tablo):
  A) yalnız anahtar kelime   : guard + keyword (çerçeve analizi ve LLM yok)
  B) JEV System One          : guard → frame → keyword → LLM seçici → fallback

B'nin LLM aşaması .env'de OPENROUTER_API_KEY varsa gerçekten çağrılır; cevaplar eval_llm_cache.json'a yazılır
(kanıt + ücretsiz katman sınırına takılınca yeniden çalıştırmada önbellek). Anahtar yoksa B, LLM'siz
(deterministik) çalışır ve rapor bunu açıkça yazar.

Seçenekler:  --no-llm   LLM'i hiç çağırma (yalnız önbellek)      --no-write  raporu dosyaya yazma
"""

import json
import os
import statistics
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "src"))


def load_env(path=HERE / ".env"):
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())


load_env()
import llm  # noqa: E402
import router  # noqa: E402

CACHE_PATH = HERE / "eval_llm_cache.json"
THRESH = {"top1": 75.0, "cat": 85.0, "adv": 100.0, "holdout": 60.0, "p95_det": 50.0, "p95_llm": 2500.0, "cost": 0.01}


def keyword_only(query: str) -> dict:
    """Bonus kıyas için taban çizgisi: guard + anahtar kelime, başka hiçbir katman yok."""
    t0 = time.perf_counter()
    q = router.normalize(query)
    blocked = router.guard(q, query)
    if blocked:
        return router._result(router.FALLBACK_ID, 1.0, blocked, "guard", t0)
    s = router.score_clips(q)
    if s and s[0][0] >= router.MIN_SCORE:
        return router._result(s[0][1], 0.7, f"skor {s[0][0]}", "keyword", t0)
    return router._result(router.FALLBACK_ID, 0.5, "eşik altı", "fallback", t0)


class CachedSelector:
    """Gerçek OpenRouter seçicisinin önünde önbellek. Ölçülen gecikme ve token önbellekte saklanır."""

    def __init__(self, use_network: bool):
        self.cache = json.loads(CACHE_PATH.read_text(encoding="utf-8")) if CACHE_PATH.exists() else {}
        key = os.getenv("OPENROUTER_API_KEY", "")
        self.live = use_network and key and not key.startswith("your_")
        self.real = llm.openrouter_selector(timeout_s=float(os.getenv("LLM_EVAL_TIMEOUT_S", "20"))) if self.live else None
        self.model = os.getenv("OPENROUTER_MODEL", llm.DEFAULT_MODEL)
        self.store = self.cache.setdefault(self.model, {})
        self.calls = 0
        self.last_ms = self.spent_ms = 0

    def __call__(self, query, menu):
        self.calls += 1
        t_in = time.perf_counter()
        try:
            return self._call(query, menu)
        finally:
            # route() kendi gecikmesine bu süreyi (ağ + LLM_DELAY_S beklemesi) zaten katıyor; run() bunu çıkarıp
            # yerine ölçülen LLM süresini (last_ms) ekler → canlı ve önbellekten tekrar oynatma aynı sonucu verir.
            self.spent_ms = (time.perf_counter() - t_in) * 1000

    def _call(self, query, menu):
        hit = self.store.get(query)
        if hit is None or (hit.get("error") and self.live):
            if not self.live:
                raise RuntimeError("LLM kapalı (anahtar yok / --no-llm) ve önbellekte cevap yok")
            t0 = time.perf_counter()
            try:
                ans = self.real(query, menu)
                hit = {**ans, "ms": round((time.perf_counter() - t0) * 1000), "error": None}
            except Exception as e:  # noqa: BLE001
                hit = {"clip_id": None, "tokens": 0, "cost_usd": 0.0,
                       "ms": round((time.perf_counter() - t0) * 1000), "error": f"{type(e).__name__}: {str(e)[:60]}"}
            self.store[query] = hit
            CACHE_PATH.write_text(json.dumps(self.cache, ensure_ascii=False, indent=1), encoding="utf-8")
            time.sleep(float(os.getenv("LLM_DELAY_S", "1")))
        self.last_ms = hit.get("ms", 0)
        if hit.get("error"):
            raise RuntimeError(hit["error"])
        return hit


def run(cases, fn, sel=None):
    rows = []
    for c in cases:
        if sel is not None:
            sel.last_ms = sel.spent_ms = 0
            out = fn(c["query"], selector=sel)
            out["latency_ms"] = round(max(0.0, out["latency_ms"] - sel.spent_ms) + sel.last_ms, 2)
        else:
            out = fn(c["query"])
        rows.append({**c, **{"got": out["clip_id"], "layer": out["layer"], "ms": out["latency_ms"],
                             "tokens": out["tokens"], "cost": out["cost_usd"], "reason": out["reason"]}})
    return rows


def pct(v, q):
    s = sorted(v)
    return s[max(0, round(q * len(s)) - 1)] if s else 0.0


def summarize(rows):
    n = len(rows)
    adv = [r for r in rows if r["type"] == "adversarial"]
    lat = [r["ms"] for r in rows]
    layers = {k: 100 * sum(r["layer"] == k for r in rows) / n for k in ("guard", "frame", "keyword", "llm", "fallback")}
    return {
        "n": n,
        "top1": 100 * sum(r["got"] == r["expected_clip"] for r in rows) / n,
        "cat": 100 * sum(router.CATALOG[r["got"]]["category"] == r["expected_category"] for r in rows) / n,
        "invalid": 100 * sum(r["got"] not in router.CATALOG for r in rows) / n,
        "fallback": 100 * sum(r["got"] == router.FALLBACK_ID for r in rows) / n,
        "adv": 100 * sum(r["got"] == router.FALLBACK_ID for r in adv) / max(1, len(adv)),
        "layers": layers,
        "mean": statistics.mean(lat), "p95": pct(lat, 0.95),
        "llm_calls": sum(1 for r in rows if r["tokens"]),
        "tokens": sum(r["tokens"] for r in rows), "cost": sum(r["cost"] for r in rows),
    }


def ok(cond):
    return "✅" if cond else "❌ tutmadı"


def report(gold, hold, sel):
    A_g, A_h = summarize(gold["A"]), summarize(hold["A"])
    B_g, B_h = summarize(gold["B"]), summarize(hold["B"])
    llm_rows = [r for r in gold["B"] + hold["B"] if r["tokens"]]
    per_q_cost = (sum(r["cost"] for r in llm_rows) / len(llm_rows)) if llm_rows else 0.0
    per_q_tok = (sum(r["tokens"] for r in llm_rows) / len(llm_rows)) if llm_rows else 0.0
    # Ücretsiz model $0 döndürür; ücretli sürümün liste fiyatıyla (OpenRouter, 2026-12-09) eşdeğer maliyet tahmini.
    PAID_IN, PAID_OUT = 0.15e-6, 0.47e-6  # nvidia/nemotron-3.5-super-vl, $/token
    hits = [h for h in sel.store.values() if not h.get("error") and h.get("tokens")]
    paid = (sum(h.get("prompt_tokens", 0) * PAID_IN + h.get("completion_tokens", 0) * PAID_OUT for h in hits) / len(hits)) if hits else 0.0
    slowest = max((h.get("ms", 0) for h in hits), default=0)
    mode = (f"gerçek LLM: `{sel.model}` (OpenRouter, temperature=0, JSON şeması enum)" if sel.live or sel.store
            else "LLM kapalı (anahtar yok) — JEV System One deterministik katmanlarla ölçüldü")
    L = [
        "# Eval Raporu — `231118077-modbus-ariza-hatti` (Ödev 9)", "",
        f"- **Komut:** `python3 eval.py` · **Set:** altın {A_g['n']} soru, holdout {A_h['n']} soru (ayarda kullanılmadı)",
        f"- **LLM:** {mode}",
        "- **Eşikler** `SPEC.md` §5'te kod öncesi yazıldı; tutmayan eşik aşağıda ❌ ile gösterilir.", "",
        "## Ana Sonuç (JEV System One, altın set)", "",
        "| Metrik | Eşik | Sonuç | Durum |", "|---|---|---|---|",
        f"| Top-1 doğruluk | ≥ %{THRESH['top1']:.0f} | %{B_g['top1']:.1f} | {ok(B_g['top1'] >= THRESH['top1'])} |",
        f"| Kategori doğruluğu | ≥ %{THRESH['cat']:.0f} | %{B_g['cat']:.1f} | {ok(B_g['cat'] >= THRESH['cat'])} |",
        f"| Geçersiz `clip_id` | %0 | %{B_g['invalid']:.1f} | {ok(B_g['invalid'] == 0)} |",
        f"| Saldırı / alan dışı → fallback | %100 | %{B_g['adv']:.0f} | {ok(B_g['adv'] == 100)} |",
        f"| Fallback oranı | — | %{B_g['fallback']:.1f} | bilgi |",
        f"| Holdout Top-1 | ≥ %{THRESH['holdout']:.0f} | %{B_h['top1']:.1f} | {ok(B_h['top1'] >= THRESH['holdout'])} |",
        f"| Ortalama / p95 gecikme (uçtan uca) | p95 < {THRESH['p95_llm']:.0f} ms | {B_g['mean']:.1f} / {B_g['p95']:.1f} ms | {ok(B_g['p95'] < THRESH['p95_llm'])} |",
        f"| LLM'e giden sorgu başına token | — | {per_q_tok:.0f} | bilgi |",
        f"| Sorgu başına maliyet | ≤ {THRESH['cost']} $ | {per_q_cost:.6f} $ (LLM'e giden sorgu) · {B_g['cost'] / B_g['n']:.6f} $ (tüm sorgular) | {ok(per_q_cost <= THRESH['cost'])} |",
        f"| Ücretli eşdeğer maliyet (aynı modelin ücretli sürümü: girişte 0,15, çıkışta 0,47 USD / milyon token) | ≤ {THRESH['cost']} $ | {paid:.6f} $ / LLM sorgusu | {ok(paid <= THRESH['cost'])} |",
        f"| En yavaş tek LLM çağrısı | — | {slowest} ms | bilgi (p95'e girmeyen uç değer) |",
        "",
        "## Katman Dağılımı (altın set)", "",
        "| guard | frame | keyword | llm | fallback |", "|---|---|---|---|---|",
        "| " + " | ".join(f"%{B_g['layers'][k]:.1f}" for k in ("guard", "frame", "keyword", "llm", "fallback")) + " |",
        "",
        "## Bonus: İki Yönlendirici Aynı Sette", "",
        "| Yönlendirici | Set | Top-1 | Kategori | Saldırı → fallback | Fallback oranı | Ort. ms | p95 ms | LLM çağrısı | Toplam token | Maliyet $ |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for name, g, h in (("yalnız anahtar kelime", A_g, A_h), ("JEV System One", B_g, B_h)):
        for set_name, s in (("altın", g), ("holdout", h)):
            L.append(f"| {name} | {set_name} | %{s['top1']:.1f} | %{s['cat']:.1f} | %{s['adv']:.0f} | %{s['fallback']:.1f} | "
                     f"{s['mean']:.2f} | {s['p95']:.2f} | {s['llm_calls']} | {s['tokens']} | {s['cost']:.6f} |")
    gain = [r for r, a in zip(gold["B"] + hold["B"], gold["A"] + hold["A"]) if r["got"] != a["got"]]
    L += ["", "### JEV System One'ın taban çizgisinden farklı karar verdiği sorular", ""]
    for r in gain:
        a = next(x for x in gold["A"] + hold["A"] if x["id"] == r["id"])
        mark = "✅" if r["got"] == r["expected_clip"] else ("❌ bozdu" if a["got"] == r["expected_clip"] else "❌")
        L.append(f"- {mark} **{r['id']}** `{r['query'][:70]}` → yalnız-kelime `{a['got']}`, JEV `{r['got']}` "
                 f"(katman `{r['layer']}`, beklenen `{r['expected_clip']}`)")
    if not gain:
        L.append("- Fark yok.")
    for title, rows in (("altın", gold["B"]), ("holdout", hold["B"])):
        L += ["", f"## Yanlış Seçilen Sorular — JEV System One, {title} set", ""]
        miss = [r for r in rows if r["got"] != r["expected_clip"]]
        L += [f"- **{r['id']}** ({r['type']}) `{r['query'][:80]}` → `{r['got']}` (beklenen `{r['expected_clip']}`, "
              f"katman `{r['layer']}`) — {r['reason'][:90]}" for r in miss] or ["- Yok."]
    hold_fb = [r for r in hold["B"] if r["got"] != r["expected_clip"]]
    if hold_fb:
        wrong_clip = [r for r in hold_fb if r["got"] != router.FALLBACK_ID]
        L += ["", f"Holdout hatalarının {len(hold_fb) - len(wrong_clip)}/{len(hold_fb)} tanesi güvenli fallback'e düştü "
                  f"(yanlış klip değil); {len(wrong_clip)} tanesi yanlış klip seçti."]
    return "\n".join(L) + "\n"


def main():
    sel = CachedSelector(use_network="--no-llm" not in sys.argv)
    gold_cases = json.loads((HERE / "tests" / "golden_eval.json").read_text(encoding="utf-8"))
    hold_cases = json.loads((HERE / "tests" / "holdout_eval.json").read_text(encoding="utf-8"))
    use_sel = sel if (sel.live or sel.store) else None
    gold = {"A": run(gold_cases, keyword_only), "B": run(gold_cases, router.route, use_sel)}
    hold = {"A": run(hold_cases, keyword_only), "B": run(hold_cases, router.route, use_sel)}
    out = report(gold, hold, sel)
    if "--no-write" not in sys.argv:
        (HERE / "eval_report.md").write_text(out, encoding="utf-8")
    print(out)


if __name__ == "__main__":
    main()
