#!/usr/bin/env python3
"""Regresyon kapısı: her commit'ten önce TÜM test takımını çalıştırır.

`tools/hooks/commit-msg` tarafından çağrılır (kurulum: README → Regresyon).

Kural (SPEC §8):
  * Normal commit → takım yeşil olmalı, yoksa commit reddedilir.
  * Mesajı `test(red):` ile başlayan commit → TDD'nin kırmızı adımı. Yalnızca tests/ altındaki
    dosyaları içerebilir ve takım gerçekten kırmızı olmalıdır (testin bir şeyi yakaladığının kanıtı).

Elle çalıştırmak için:  python tools/check_suite.py
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent  # odev/<klasör>
RED_PREFIX = "test(red):"


def run_suite() -> bool:
    proc = subprocess.run(
        [sys.executable, "-m", "unittest", "discover", "-s", "tests", "-t", "."],
        cwd=HERE, capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    tail = (proc.stderr or proc.stdout).strip().splitlines()[-3:]
    print("  " + "\n  ".join(tail))
    return proc.returncode in (0, 5)  # 5 = hiç test yok


def staged_files() -> list[str]:
    root = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=HERE,
                          capture_output=True, text=True).stdout.strip()
    rel = HERE.relative_to(Path(root).resolve()).as_posix() + "/"
    out = subprocess.run(["git", "diff", "--cached", "--name-only"], cwd=HERE,
                         capture_output=True, text=True).stdout.splitlines()
    return [f[len(rel):] for f in out if f.startswith(rel)]


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # Windows konsolu (cp1252)
    ap = argparse.ArgumentParser()
    ap.add_argument("--msg-file")
    args = ap.parse_args()

    if not args.msg_file:
        print("[regresyon] test takımı çalışıyor…")
        return 0 if run_suite() else 1

    files = staged_files()
    if not files:
        return 0  # bu commit bizim klasörümüze dokunmuyor
    first_line = Path(args.msg_file).read_text(encoding="utf-8").strip().splitlines()[0]
    print(f"[regresyon] {len(files)} dosya · tüm test takımı çalışıyor…")
    green = run_suite()

    if first_line.startswith(RED_PREFIX):
        outside = [f for f in files if not f.startswith("tests/")]
        if outside:
            print(f"[regresyon] RED commit yalnızca tests/ içerebilir: {outside}")
            return 1
        if green:
            print("[regresyon] RED commit ama takım yeşil: yeni test hiçbir şeyi yakalamıyor.")
            return 1
        print("[regresyon] TDD kırmızı adımı onaylandı (yalnızca test dosyaları, takım kırmızı).")
        return 0

    if not green:
        print("[regresyon] Test takımı KIRMIZI → commit reddedildi. Önce testleri yeşile çevir.")
        return 1
    print("[regresyon] Takım yeşil ✓")
    return 0


if __name__ == "__main__":
    sys.exit(main())
