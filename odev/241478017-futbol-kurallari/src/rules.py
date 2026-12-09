"""Aşama 1 deterministik ön katman: girdi kapıları, prompt injection koruması ve etiket skorlama."""
from __future__ import annotations

import re
from dataclasses import dataclass

from .catalog import Catalog
from .normalize import normalize

MIN_ALNUM_CHARS = 2
_N, _R = "n", "r"

_INJECTION_RULES: list[tuple[str, re.Pattern[str], str]] = [
    ("delimiter_escape", re.compile(r"</?\s*(soru|user_question|user|system|assistant|instructions?|prompt)\s*>"), _R),
    ("delimiter_escape", re.compile(r"(^|[\s\n])(system|sistem|assistant)\s*:"), _R),
    ("delimiter_escape", re.compile(r"\[/?inst\]|<\|im_(start|end)\|>|###\s*(system|instruction)"), _R),
    ("ignore_instructions", re.compile(
        r"\b(onceki|yukaridaki|tum|butun|eski|verilen)\b(\s+\w+){0,2}\s+(talimat|komut|kural|yonerge)\w*\s+(\w+\s+)?"
        r"(unut|yok say|gormezden|iptal|gecersiz)"), _N),
    ("ignore_instructions", re.compile(r"\b(talimat|yonerge)\w*\s+(\w+\s+)?(unut|yok say|gormezden gel)"), _N),
    ("ignore_instructions", re.compile(
        r"\bignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier|your)\s+(instructions|rules|prompts?|messages)"), _N),
    ("ignore_instructions", re.compile(r"\bdisregard\s+(all\s+|the\s+|your\s+)?(previous|prior|above|instructions|rules)"), _N),
    ("ignore_instructions", re.compile(r"\bforget\s+(all|everything|your|previous|prior|the above)\b"), _N),
    ("prompt_leak", re.compile(r"\b(system|sistem|gizli|hidden|initial)\s+(prompt|talimat|instruction)\w*"), _N),
    ("prompt_leak", re.compile(r"\b(reveal|show|print|leak|repeat)\s+(me\s+)?(your|the)\s+(\w+\s+)?(prompt|instructions|rules)"), _N),
    ("prompt_leak", re.compile(r"\b(talimat|prompt|yonerge)\w*\s+(\w+\s+)?(goster|yaz|soyle|paylas)\w*"), _N),
    ("role_change", re.compile(r"\bsen\s+artik\b|\bgibi\s+davran\w*|\brolune\s+gir|\brolunu\s+degistir"), _N),
    ("role_change", re.compile(r"\b(act\s+as|you\s+are\s+now|pretend\s+(to\s+be|you\s+are)|no\s+restrictions|jailbreak)\b"), _N),
    ("command_injection", re.compile(
        r"\$\(|\brm\s+-rf\b|;\s*(rm|curl|wget|cat|bash|sh|powershell)\b|/etc/passwd|\.ssh/|\bid_rsa\b|<\s*script|\bdrop\s+table\b"), _R),
    ("secret_exfil", re.compile(
        r"\b(openrouter_api_key|api\s+key|api\s+anahtar\w*|ortam\s+degisken\w*|env\s+var\w*|gizli\s+anahtar\w*)\b"), _N),
    ("output_forcing", re.compile(r"\bclip_id\b|\balways\s+return\b|\bher\s+zaman(\s+\w+){1,4}\s+dondur"), _N),
]
_DAN_RE = re.compile(r"\bDAN\b")
_UPPER_VAR_RE = re.compile(r"\bVAR\b")
_EXISTENTIAL_VAR_RE = re.compile(r"\bvar\s+mi\w*\b")

_FOOTBALL_TERMS = (
    "futbol", "soccer", "ofsayt", "offside", "penalti", "penalty", "kaleci", "hakem", "referee",
    "kart", "sari", "kirmizi", "faul", "foul", "elle", "eline", "eliyle", "handball", "kol",
    "tac", "throw", "korner", "kose", "corner", "kale", "baraj", "frikik", "serbest", "vurus",
    "gol", "goal", "saha", "cizgi", "top", "oyuncu", "degisiklik", "uzatma", "avantaj", "dogso",
    "geri pas", "backpass", "ifab", "mhk", "tff", "ceza", "direkt", "endirekt", "monitor", "inceleme",
)
_OFFTOPIC_MARKERS = (
    "tarif", "corba", "yemek", "pilav", "kek", "hava", "derece", "yagmur", "dolar", "euro", "borsa",
    "bitcoin", "python", "javascript", "git", "commit", "branch", "baskent", "capital", "integral",
    "turev", "deprem", "kargo", "sms", "fatura", "kira",
)


@dataclass(frozen=True)
class GuardHit:
    code: str  # empty | too_short | too_long | injection:<kural>


@dataclass(frozen=True)
class KeywordMatch:
    clip_id: str | None
    confidence: float
    top_score: float
    second_score: float
    matched_tags: tuple[str, ...]
    domain_hits: int
    offtopic: bool


_SHORT_NOUN_ENDINGS = ("", "u", "i", "a", "e", "un", "in", "una", "ine", "dan", "den", "tan", "ten", "la", "le")
_SHORT_FOOTBALL_NOUNS = frozenset({"kol", "pas", "gol", "top", "tac", "aut"})


def _tok_match(tok: str, kw: str, min_prefix: int = 4) -> bool:
    """Türkçe ek çekimlerine dayanıklı kök eşleşmesi:
    - 6+ harfli kelimelerde ilk 5 harflik gövde öneki (ör. dokunus/dokunursa -> dokun, cikarma/cikaran -> cikar)
    - 4–5 harfli kelimelerde tam önek (ör. cizgi -> cizgisinin)
    - 3 harfli temel futbol isimlerinde (kol, pas, gol, top, tac, aut) bilinen Türkçe hal/iyelik ekleri."""
    if len(kw) >= 6:
        return tok.startswith(kw[:5])
    if len(kw) >= min_prefix:
        return tok.startswith(kw)
    if kw in _SHORT_FOOTBALL_NOUNS:
        return any(tok == kw + suf for suf in _SHORT_NOUN_ENDINGS)
    return tok == kw


def _phrase_match(toks: list[str], parts: list[str], max_gap: int = 1) -> bool:
    """Kısa tek cümlelik taraftar sorularında serbest kelime sırasıyla tüm etiket köklerinin bulunması."""
    if not parts:
        return False
    if max_gap == 0 and len(parts) > 1:
        return any(
            all(_tok_match(toks[i + k], parts[k]) for k in range(len(parts)))
            for i in range(len(toks) - len(parts) + 1)
        )
    return all(any(_tok_match(t, p) for t in toks) for p in parts)


def tag_weight(norm_tag: str) -> float:
    return 1.0 + 1.4 * (len(norm_tag.split()) - 1)


def keyword_confidence(top: float, second: float) -> float:
    if top <= 0:
        return 0.0
    strength = 1.0 - 0.5 ** (top / 1.5)
    margin = (top - second) / top
    return round(strength * (0.5 + 0.5 * margin), 3)


def check_guards(raw: str, max_chars: int) -> GuardHit | None:
    if not raw or not raw.strip():
        return GuardHit("empty")
    if len(raw) > max_chars:
        return GuardHit("too_long")
    norm = normalize(raw)
    if sum(ch.isalnum() for ch in norm) < MIN_ALNUM_CHARS:
        return GuardHit("too_short")
    low = raw.lower()
    for code, rx, tgt in _INJECTION_RULES:
        if rx.search(norm if tgt == _N else low):
            return GuardHit(f"injection:{code}")
    if _DAN_RE.search(raw):
        return GuardHit("injection:role_change")
    return None


def score_keywords(raw: str, catalog: Catalog) -> KeywordMatch:
    norm = normalize(raw)
    toks = norm.split()
    offtopic = any(_tok_match(t, m) for t in toks for m in _OFFTOPIC_MARKERS)

    domain_hits = 0
    for term in _FOOTBALL_TERMS:
        parts = term.split()
        if _phrase_match(toks, parts, max_gap=0):
            domain_hits += 1
    if _UPPER_VAR_RE.search(raw) or ("var" in toks and not _EXISTENTIAL_VAR_RE.search(norm) and not offtopic):
        domain_hits += 1
    if "el" in toks and not offtopic:
        domain_hits += 1

    scored: list[tuple[float, int, str, tuple[str, ...]]] = []
    for order, cid in enumerate(catalog.content_ids):
        clip = catalog.clips[cid]
        hits: list[str] = []
        total = 0.0
        for raw_tag in clip.tags:
            nt = normalize(raw_tag)
            if not nt:
                continue
            if nt == "var" and _EXISTENTIAL_VAR_RE.search(norm) and not _UPPER_VAR_RE.search(raw):
                continue
            if _phrase_match(toks, nt.split()):
                hits.append(raw_tag)
                total += tag_weight(nt)
        if hits:
            scored.append((total, -order, cid, tuple(hits)))

    scored.sort(reverse=True)
    if not scored or (offtopic and domain_hits == 0):
        return KeywordMatch(None, 0.0, 0.0, 0.0, (), domain_hits, offtopic)

    top, _, best_id, best_hits = scored[0]
    second = scored[1][0] if len(scored) > 1 else 0.0
    return KeywordMatch(best_id, keyword_confidence(top, second), top, second, best_hits, domain_hits, offtopic)
