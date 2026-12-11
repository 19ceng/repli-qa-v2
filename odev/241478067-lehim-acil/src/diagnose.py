"""Ödev 10: belirtilerden deterministik Mermaid onarım akışı üretir (SPEC 10.2).

Saf fonksiyon: rastgelelik, saat, ağ veya LLM yok. Aynı girdi her zaman bayt bayt aynı çıktıyı verir.
Şema etiketleri yalnızca teshis.json ve catalog.json'dan gelir; kullanıcı metni şemaya girmez.
"""

import html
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
PHASE_HANDS = {p["id"]: p["hands_on_s"] for p in TESHIS["phases"]}
RISK_LEVELS = ["yok", "düşük", "düşük", "orta", "yüksek", "kritik"]
CRIT_RISK = 4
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
            "watch_s": clip["end_s"] - clip["start_s"],
            "hands_on_s": PHASE_HANDS[phase],
        })

    return {
        "mermaid": _mermaid(known, steps, ctx),
        "timeline": _timeline(steps),
        "summary": _summary(known, steps),
        "joint_svg": joint_svg(known, steps, ctx),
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


# ---------------------------------------------------------------- SPEC 10.5: süre, risk, gantt


def _risk(known: list[str]) -> dict:
    if not known:
        return {"score": 0, "level": "yok", "drivers": []}
    top = max(SYMPTOMS[s]["risk"] for s in known)
    score = min(5, top + (1 if len(known) >= 3 else 0))
    return {
        "score": score,
        "level": RISK_LEVELS[score],
        "drivers": sorted(s for s in known if SYMPTOMS[s]["risk"] == top),
    }


def _summary(known: list[str], steps: list[dict]) -> dict:
    watch = sum(st["watch_s"] for st in steps)
    hands = sum(st["hands_on_s"] for st in steps)
    return {"watch_s": watch, "hands_on_s": hands, "total_s": watch + hands, "risk": _risk(known)}


def _gantt_label(text: str) -> str:
    text = " ".join(str(text).split())
    return text.replace(":", " –").replace(";", ",").replace("#", "No")


def _is_crit(step: dict) -> bool:
    return any(SYMPTOMS[s]["risk"] >= CRIT_RISK for s in step["symptoms"])


def _timeline(steps: list[dict]) -> str:
    """Mermaid gantt: her adım bir görev; süre = klibi izle + fazın uygulama süresi."""
    if not steps:
        return ""
    total = sum(st["watch_s"] + st["hands_on_s"] for st in steps)
    lines = [
        "gantt",
        f"  title Onarım planı · toplam {total // 60} dk {total % 60} sn",
        "  dateFormat X",
        "  axisFormat %M:%S",
        "  todayMarker off",
    ]
    current = None
    for st in steps:
        if st["phase"] != current:
            current = st["phase"]
            lines.append(f"  section {_gantt_label(st['phase_label'])}")
        dur = st["watch_s"] + st["hands_on_s"]
        tag = "crit, " if _is_crit(st) else ""
        # Mermaid 11, dateFormat X ile verilen mutlak başlangıçları yok sayıp hepsini 0'a
        # dayıyordu; zincirleme "after" bağımlılığı ardışıklığı açıkça kurar.
        start = "0" if st["n"] == 1 else f"after t{st['n'] - 1}"
        lines.append(f"  {st['n']}. {_gantt_label(st['title'])} :{tag}t{st['n']}, {start}, {dur}s")
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- SPEC 10.5: eklem kesiti SVG

SOLDER = "#c9ced6"
COPPER = "#d98b3a"
BOARD = "#1f5a3a"
LEFT, RIGHT, NEIGHBOR = 200, 440, 600
PAD_Y = 244

# Kusur -> (marker x, y). Konumlar sabittir; çizim yalnızca seçime bağlıdır.
MARKERS = {
    "tip_black": (170, 92), "tip_dewet": (196, 120), "tip_cold": (112, 150),
    "ball": (150, 196), "dull_crack": (500, 196), "blob": (472, 160),
    "bridge": (540, 222), "pad_lift": (128, 268), "residue": (330, 300),
    "polarity": (320, 112), "stuck": (360, 60), "pump": (680, 40),
}


def _fillet(cx: int, kart: str, scale: float = 1.0, fill: str = SOLDER) -> str:
    if kart == "smd":
        outer = cx - 32 if cx < 320 else cx + 32
        inner = cx + 6 if cx < 320 else cx - 6
        top = PAD_Y - int(26 * scale)
        return (f'<path d="M{outer},{PAD_Y} Q{(outer + inner) // 2},{PAD_Y - 4} {inner},{top} '
                f'L{inner},{PAD_Y} Z" fill="{fill}"/>')
    h = int(30 * scale)
    w = int(32 * scale)
    return (f'<path d="M{cx - w},{PAD_Y} Q{cx - 4},{PAD_Y - 6} {cx - 4},{PAD_Y - h} L{cx + 4},{PAD_Y - h} '
            f'Q{cx + 4},{PAD_Y - 6} {cx + w},{PAD_Y} Z" fill="{fill}"/>')


def _scene(kart: str, wrong_polarity: bool) -> list[str]:
    out = [
        '<rect width="720" height="360" rx="14" fill="#14110f"/>',
        f'<rect x="40" y="{PAD_Y + 6}" width="640" height="44" rx="3" fill="{BOARD}"/>',
        f'<rect x="40" y="{PAD_Y + 6}" width="640" height="3" fill="#2f7a52"/>',
        f'<text x="52" y="{PAD_Y + 36}" fill="#9fd3b1" font-size="12" font-family="monospace">FR4 kart</text>',
    ]
    for cx, w in ((LEFT, 64), (RIGHT, 64), (NEIGHBOR, 52)):
        out.append(f'<rect x="{cx - w // 2}" y="{PAD_Y}" width="{w}" height="6" fill="{COPPER}"/>')
    out.append(f'<text x="{NEIGHBOR - 24}" y="{PAD_Y - 10}" fill="#8a7d70" font-size="11" '
               f'font-family="monospace">komşu ped</text>')
    if kart == "smd":
        out += [
            f'<rect x="{LEFT}" y="{PAD_Y - 30}" width="{RIGHT - LEFT}" height="28" rx="3" fill="#2b2724"/>',
            f'<rect x="{LEFT}" y="{PAD_Y - 30}" width="20" height="28" fill="#9aa1aa"/>',
            f'<rect x="{RIGHT - 20}" y="{PAD_Y - 30}" width="20" height="28" fill="#9aa1aa"/>',
            f'<text x="320" y="{PAD_Y - 11}" fill="#d6cbbf" font-size="12" text-anchor="middle" '
            f'font-family="monospace">SMD 1206</text>',
        ]
        band_x = LEFT + 28 if wrong_polarity else RIGHT - 36
        out.append(f'<rect x="{band_x}" y="{PAD_Y - 30}" width="8" height="28" fill="#e8e2da"/>')
        out += [_fillet(LEFT, kart), _fillet(RIGHT, kart)]
    else:
        for cx in (LEFT, RIGHT):
            out.append(f'<rect x="{cx - 6}" y="{PAD_Y}" width="12" height="50" fill="#0e2a1c"/>')
            out.append(f'<path d="M{cx},{PAD_Y + 40} L{cx},170 L{320 + (cx - 320) // 2},170" '
                       f'stroke="#b8bec6" stroke-width="4" fill="none"/>')
        out += [
            '<rect x="250" y="146" width="140" height="48" rx="22" fill="#4a3f8f"/>',
            '<text x="320" y="176" fill="#e6e0ff" font-size="12" text-anchor="middle" '
            'font-family="monospace">diyot / elko</text>',
        ]
        band_x = 262 if wrong_polarity else 362
        out.append(f'<rect x="{band_x}" y="146" width="14" height="48" fill="#e8e2da" opacity="0.85"/>')
        out += [_fillet(LEFT, kart), _fillet(RIGHT, kart)]
    # havya: sol üstten sol ekleme doğru
    out += [
        '<path d="M24,20 L64,8 L132,96 L106,112 Z" fill="#3a312a" stroke="#5a4c40"/>',
        '<path d="M106,112 L132,96 L178,150 L170,158 Z" fill="#9aa1aa"/>',
        '<text x="30" y="52" fill="#8a7d70" font-size="11" font-family="monospace">havya</text>',
    ]
    return out


def _defect(defect: str, kart: str) -> list[str]:
    d = {
        "tip_black": ['<path d="M150,124 L162,116 L178,150 L170,158 Z" fill="#0a0908" stroke="#000"/>'],
        "tip_dewet": [f'<circle cx="{x}" cy="{y}" r="4" fill="{SOLDER}" stroke="#6b7280"/>'
                      for x, y in ((150, 132), (160, 142), (168, 152), (142, 122))],
        "tip_cold": ['<path d="M96,150 L128,150 M112,134 L112,166 M101,139 L123,161 M123,139 L101,161" '
                     'stroke="#7cc7ff" stroke-width="3"/>'],
        "ball": [f'<circle cx="{LEFT}" cy="{PAD_Y - 22}" r="24" fill="{SOLDER}" stroke="#7d848e"/>',
                 f'<circle cx="{LEFT - 8}" cy="{PAD_Y - 32}" r="6" fill="#f3f5f8" opacity="0.7"/>',
                 f'<path d="M{LEFT - 26},{PAD_Y} L{LEFT + 26},{PAD_Y}" stroke="#ef4444" '
                 f'stroke-width="2" stroke-dasharray="4 3"/>'],
        "dull_crack": [_fillet(RIGHT, kart, 1.0, "#7b7f85"),
                       f'<polyline points="{RIGHT - 14},{PAD_Y - 22} {RIGHT - 4},{PAD_Y - 14} '
                       f'{RIGHT - 12},{PAD_Y - 8} {RIGHT + 2},{PAD_Y - 2}" stroke="#111" '
                       f'stroke-width="2" fill="none"/>'],
        "blob": [f'<ellipse cx="{RIGHT}" cy="{PAD_Y - 26}" rx="44" ry="32" fill="{SOLDER}" '
                 f'stroke="#7d848e" opacity="0.92"/>'],
        "bridge": [f'<path d="M{RIGHT + 20},{PAD_Y} Q{(RIGHT + NEIGHBOR) // 2},{PAD_Y - 22} '
                   f'{NEIGHBOR + 10},{PAD_Y} Z" fill="{SOLDER}" stroke="#ef4444" stroke-width="2"/>'],
        "pad_lift": [f'<path d="M{LEFT - 32},{PAD_Y + 6} L{LEFT + 32},{PAD_Y + 6} L{LEFT - 32},{PAD_Y - 6} Z" '
                     f'fill="#ef4444" opacity="0.75"/>',
                     f'<path d="M{LEFT - 32},{PAD_Y - 6} L{LEFT + 32},{PAD_Y} L{LEFT + 32},{PAD_Y + 4} '
                     f'L{LEFT - 32},{PAD_Y - 2} Z" fill="{COPPER}"/>'],
        "residue": [f'<ellipse cx="{x}" cy="{PAD_Y + 2}" rx="{rx}" ry="7" fill="#8a5a1c" opacity="0.6"/>'
                    for x, rx in ((290, 30), (360, 18), (520, 26), (150, 16))],
        "polarity": ['<ellipse cx="320" cy="170" rx="98" ry="52" fill="none" stroke="#ef4444" '
                     'stroke-width="3" stroke-dasharray="8 5"/>'],
        "stuck": ['<path d="M320,140 L320,78 M306,92 L320,78 L334,92" stroke="#ffb23e" stroke-width="4" '
                  'fill="none"/>',
                  '<rect x="292" y="66" width="56" height="7" fill="#ef4444"/>'],
        "pump": ['<rect x="566" y="30" width="120" height="22" rx="8" fill="#3a3f46"/>',
                 '<rect x="540" y="36" width="28" height="10" fill="#6b7280"/>',
                 '<path d="M588,22 L616,60 M616,22 L588,60" stroke="#ef4444" stroke-width="4"/>'],
    }
    return d[defect]


def joint_svg(known: list[str], steps: list[dict], ctx: dict) -> str:
    """Seçili belirtilerden eklem kesiti üretir. Yalnız sabit şekiller ve kaçışlı katalog metni."""
    kart = ctx.get("kart", "delikli")
    first_step: dict[str, int] = {}
    for st in steps:
        for sid in st["symptoms"]:
            first_step.setdefault(sid, st["n"])
    fallback = steps[-1]["n"] if steps else 0
    defects = {SYMPTOMS[s]["defect"] for s in known}
    state = "defect" if known else "healthy"
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360" role="img" '
        f'data-kart="{html.escape(kart)}" data-state="{state}">',
        f'<title>{html.escape("Eklem kesiti: " + (str(len(known)) + " kusur" if known else "sağlıklı"))}</title>',
    ]
    parts += _scene(kart, "polarity" in defects)
    for sid in known:
        sym = SYMPTOMS[sid]
        n = first_step.get(sid, fallback)
        mx, my = MARKERS[sym["defect"]]
        parts.append(f'<g class="defect" data-defect="{sym["defect"]}" data-symptom="{sid}" data-step="{n}">')
        tip = sym["label"] + " → adım " + str(n)
        parts.append(f"<title>{html.escape(tip)}</title>")
        parts += _defect(sym["defect"], kart)
        parts.append(f'<g class="marker"><circle cx="{mx}" cy="{my}" r="12" fill="#ffb23e" stroke="#14110f" '
                     f'stroke-width="2"/><text x="{mx}" y="{my + 4}" font-size="12" font-weight="700" '
                     f'text-anchor="middle" fill="#14110f" font-family="monospace">{n}</text></g>')
        parts.append("</g>")
    if not known:
        parts.append('<text x="680" y="336" fill="#7fd18b" font-size="13" text-anchor="end" '
                     'font-family="monospace">sağlıklı eklem: içbükey, parlak, ped tam ıslanmış</text>')
    parts.append("</svg>")
    return "\n".join(parts) + "\n"
