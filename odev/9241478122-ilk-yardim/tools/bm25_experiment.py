#!/usr/bin/env python3
"""Denenip REDDEDİLEN yaklaşım (SPEC §9, v2.1): anahtar kelimenin kaçırdığı sorular için LLM'siz BM25 geri getirme.

Belge = klibin başlığı ×2 + etiketleri ×2 + transkripti; Türkçe için 5 harflik önek kökü (F5).
Yalnızca Aşama 2'ye düşen soruları puanlar ve en yüksek skorlu klibi gösterir.

  python tools/bm25_experiment.py . tests/golden_eval.json tests/heldout_eval.json
"""
import sys, json, math, re
from collections import Counter
sys.path.insert(0, sys.argv[1] + "/src")
import router
cat = router.get_catalog()
STOP = set("ve ile bir bu su o da de mi mu ne icin gibi cok daha en ama ki ya veya simdi sonra once ben sen biz siz onlar benim bana beni onu ona var yok olur olsun nasil neden ne yapmali yapmaliyim yapayim yapmam lazim gerek ediyor oldu olmus olan hemen acil lutfen".split())
def toks(t, k=5):
    return [w[:k] for w in router.normalize(t).split() if w not in STOP and len(w) > 1]
docs = {}
for c in cat.clips:
    if c["clip_id"] == cat.fallback_id: continue
    docs[c["clip_id"]] = toks(c["title"])*2 + toks(" ".join(c["tags"]))*2 + toks(c["transcript"])
N = len(docs); avg = sum(map(len, docs.values()))/N
df = Counter(t for d in docs.values() for t in set(d))
tf = {k: Counter(v) for k, v in docs.items()}
def score(q, k1=1.2, b=0.75):
    qt = set(toks(q)); out = {}
    for cid, c in tf.items():
        s = 0.0; L = len(docs[cid])
        for t in qt:
            if t in c:
                idf = math.log(1 + (N - df[t] + .5)/(df[t] + .5))
                s += idf * c[t]*(k1+1)/(c[t] + k1*(1-b+b*L/avg))
        out[cid] = s
    return sorted(out.items(), key=lambda x: -x[1])
for f in sys.argv[2:]:
    print("==", f)
    for c in json.load(open(f, encoding="utf-8")):
        d = router.decide(c["query"], llm=None)
        if d["layer"] != "fallback" or "LLM kapal" not in d["reason"]: continue
        r = score(c["query"]); (a, s1), (_, s2) = r[0], r[1]
        print(f"{c['id']:4} {c['type'][:4]} exp={c['expected_clip']:<17} top={a:<17} s1={s1:5.2f} s2={s2:5.2f} ratio={s1/max(s2,1e-9):4.2f} {'OK' if a==c['expected_clip'] else '--'} | {c['query'][:55]}")
