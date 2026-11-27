#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
repli-qa · Otomatik LEADERBOARD.md ve scoring/results.json Üreticisi
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from evaluate_pr import FOLDER_RE, evaluate_submission_dir, scan_secrets  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
ODEV_DIR = ROOT / "odev"
SCORING_DIR = ROOT / "scoring"
LEADERBOARD_PATH = ROOT / "LEADERBOARD.md"


def main():
    rows = []
    if ODEV_DIR.is_dir():
        for child in sorted(ODEV_DIR.iterdir()):
            if not child.is_dir():
                continue
            if child.name == "000000000-hackertubes-ornek":
                continue
            if not FOLDER_RE.match(child.name):
                continue
            secrets = scan_secrets(child)
            res = evaluate_submission_dir(child)
            res["secret_issues"] = secrets
            res["status"] = "❌ Gizli Anahtar İhlali" if secrets else (
                "✅ Geçti" if res["score"] >= 60 else "⚠️ Eksik Dosya"
            )
            rows.append(res)

    rows.sort(key=lambda r: (-r["score"], -r["golden_count"], r["folder"]))

    SCORING_DIR.mkdir(exist_ok=True)
    (SCORING_DIR / "results.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    lines = [
        "# LEADERBOARD — `repli-qa` Deterministik Ön-Değerlendirme Tablosu",
        "",
        "> Bu dosya `.github/workflows/score.yml` tarafından `odev/**` altına merge edilen teslimlerden **otomatik** üretilir. Manuel düzenlemeyin.",
        "",
        "| Sıra | Öğrenci / Kod Adı | Deterministik Skor (/100) | Altın Set (Soru) | Durum |",
        "|---|---|---:|---:|---|",
    ]
    if not rows:
        lines.append("| — | *Henüz öğrenci teslimi merge edilmedi* | — | — | Bekleniyor |")
    else:
        for idx, r in enumerate(rows, start=1):
            lines.append(
                f"| {idx} | [`{r['folder']}`](odev/{r['folder']}/) | **{r['score']}** | {r['golden_count']} | {r['status']} |"
            )

    LEADERBOARD_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[OK] LEADERBOARD.md güncellendi ({len(rows)} teslim).")


if __name__ == "__main__":
    main()
