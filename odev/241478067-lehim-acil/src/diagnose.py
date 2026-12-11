"""Ödev 10: belirtilerden deterministik Mermaid onarım akışı üretir (SPEC 10.2).

Saf fonksiyon: rastgelelik, saat, ağ veya LLM yok. Aynı girdi her zaman bayt bayt aynı çıktıyı verir.
Şema etiketleri yalnızca teshis.json ve catalog.json'dan gelir; kullanıcı metni şemaya girmez.
"""

import json
import re
from pathlib import Path

from decision import CATALOG, normalize

ROOT = Path(__file__).resolve().parent.parent
TESHIS = json.loads((ROOT / "teshis.json").read_text(encoding="utf-8"))

CLIPS = CATALOG  # clip_id -> klip
SYMPTOMS = {s["id"]: s for s in TESHIS["symptoms"]}
PHASE_ORDER = {p["id"]: i for i, p in enumerate(TESHIS["phases"])}
PHASE_LABEL = {p["id"]: p["label"] for p in TESHIS["phases"]}
VERIFY = TESHIS["verify_clip"]
VERIFY_WHY = "Onarımdan sonra bağlantılar multimetre ile doğrulanır."
MAX_TEXT = 500

_KEYWORDS = {
    sid: [re.compile(r"(?<![a-z0-9])" + re.escape(normalize(k)) + r"(?![a-z0-9])") for k in s["keywords"]]
    for sid, s in SYMPTOMS.items()
}


def map_text(text: str) -> list[str]:
    """Serbest metni belirti id'lerine eşler. Dönen liste sıralı ve tekildir; metnin kendisi saklanmaz."""
    norm = normalize(str(text or "")[:MAX_TEXT])
    return sorted(sid for sid, pats in _KEYWORDS.items() if any(p.search(norm) for p in pats))


def _context(ctx: dict | None) -> dict:
    ctx = ctx or {}
    out = {}
    for key, spec in TESHIS["context"].items():
        val = ctx.get(key)
        out[key] = val if val in spec["values"] else spec["default"]
    return out


def _label(text: str) -> str:
    """Mermaid etiketi için kaçış: tırnak ve açılı parantez entity olur, satır sonu boşluk olur."""
    text = " ".join(str(text).split())
    return text.replace("#", "#35;").replace('"', "#quot;").replace("<", "#lt;").replace(">", "#gt;")


def _applies(action: dict, ctx: dict) -> bool:
    return all(ctx.get(k) == v for k, v in action.get("when", {}).items())


def diagnose(symptoms, context: dict | None = None) -> dict:
    ctx = _context(context)
    raw = [s.strip() for s in (symptoms or []) if isinstance(s, str) and s.strip()]
    known = sorted({s for s in raw if s in SYMPTOMS}, key=lambda s: (SYMPTOMS[s]["priority"], s))
    ignored = sorted({s[:40] for s in raw if s not in SYMPTOMS})

    # clip_id -> sıralama anahtarı, gerekçe, hangi belirtilerden geldiği
    picked: dict[str, dict] = {}
    for sid in known:
        sym = SYMPTOMS[sid]
        for idx, act in enumerate(a for a in sym["actions"] if _applies(a, ctx)):
            cid = act["clip"]
            key = (PHASE_ORDER[TESHIS["clip_phase"][cid]], sym["priority"], idx, cid)
            if cid not in picked:
                picked[cid] = {"key": key, "why": act["why"], "symptoms": [sid]}
            else:
                picked[cid]["symptoms"].append(sid)
                if key < picked[cid]["key"]:
                    picked[cid].update(key=key, why=act["why"])
    if known and VERIFY not in picked:
        picked[VERIFY] = {"key": (len(PHASE_ORDER), 0, 0, VERIFY), "why": VERIFY_WHY, "symptoms": []}

    steps = []
    for n, (cid, info) in enumerate(sorted(picked.items(), key=lambda kv: kv[1]["key"]), start=1):
        clip = CLIPS[cid]
        phase = TESHIS["clip_phase"][cid]
        steps.append({
            "n": n,
            "clip_id": cid,
            "title": clip["title"],
            "phase": phase,
            "phase_label": PHASE_LABEL[phase],
            "why": info["why"],
            "symptoms": info["symptoms"],
            "youtube_id": clip["youtube_id"],
            "start_s": clip["start_s"],
            "end_s": clip["end_s"],
        })

    return {
        "mermaid": _mermaid(known, steps, ctx),
        "steps": steps,
        "symptoms": known,
        "context": ctx,
        "ignored": ignored,
    }


def _mermaid(known: list[str], steps: list[dict], ctx: dict) -> str:
    if not steps:
        return 'flowchart TD\n  start(["Belirti seçilmedi"])\n'

    ctx_text = " · ".join(TESHIS["context"][k]["labels"][v] for k, v in sorted(ctx.items()))
    lines = ["flowchart TD", f'  start(["Teşhis: {len(known)} belirti<br/>{_label(ctx_text)}"])']

    for sid in known:
        lines.append(f'  S_{sid}{{{{"{_label(SYMPTOMS[sid]["label"])}"}}}}')

    current = None
    for st in steps:
        if st["phase"] != current:
            if current is not None:
                lines.append("  end")
            current = st["phase"]
            lines.append(f'  subgraph P_{current}["{_label(st["phase_label"])}"]')
        lines.append(f'    N{st["n"]}["{st["n"]}. {_label(st["title"])}"]')
    lines.append("  end")

    lines.append("  start --> N1")
    for a, b in zip(steps, steps[1:]):
        lines.append(f'  N{a["n"]} --> N{b["n"]}')
    last = steps[-1]["n"]
    lines += [
        f'  N{last} --> Q{{"Devre çalışıyor mu?"}}',
        '  Q -->|Evet| done(["Bitti"])',
        '  Q -->|Hayır| again(["Belirtileri yeniden işaretle"])',
    ]

    first_step = {}
    for st in steps:
        for sid in st["symptoms"]:
            first_step.setdefault(sid, st["n"])
    for sid in known:
        if sid in first_step:
            lines.append(f'  S_{sid} -.-> N{first_step[sid]}')

    lines += [
        "  classDef sym fill:#3b2a12,stroke:#f59e0b,color:#fde68a",
        "  classDef ok fill:#123b22,stroke:#22c55e,color:#bbf7d0",
        "  classDef bad fill:#3b1212,stroke:#ef4444,color:#fecaca",
    ]
    if known:
        lines.append("  class " + ",".join(f"S_{s}" for s in known) + " sym")
    lines += ["  class done ok", "  class again bad"]
    return "\n".join(lines) + "\n"
