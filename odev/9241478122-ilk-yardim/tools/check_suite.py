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
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent  # odev/<klasör>
RED_PREFIX = "test(red):"


def _git(*args: str, **kw) -> str:
    return subprocess.run(["git", *args], cwd=HERE, capture_output=True, text=True,
                          encoding="utf-8", check=True, **kw).stdout


def _rel() -> str:
    root = Path(_git("rev-parse", "--show-toplevel").strip()).resolve()
    return HERE.relative_to(root).as_posix() + "/"


def run_suite(cwd: Path = HERE) -> bool:
    proc = subprocess.run(
        [sys.executable, "-m", "unittest", "discover", "-s", "tests", "-t", "."],
        cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    out = (proc.stderr or proc.stdout).strip()
    print("  " + "\n  ".join(out.splitlines()[-3:]))
    # Python 3.12: setUpClass çökerse "Ran 0 tests … FAILED" yine de 5 (hiç test yok) koduyla döner.
    # Bu durum yeşil sayılmamalı; 5 yalnızca gerçekten hiç test yoksa kabul edilir.
    return proc.returncode == 0 or (proc.returncode == 5 and "FAILED" not in out)


def run_suite_on_index() -> bool:
    """Takımı çalışma dizininde değil, commit'lenecek (staged) anlık görüntü üzerinde koşar.

    Böylece commit'e girmeyen, yalnızca diskte duran bir dosya sonucu etkileyemez.
    """
    root = _git("rev-parse", "--show-toplevel").strip()
    files = _git("ls-files", "--full-name", "--", ".").splitlines()  # index'teki dosyalar
    with tempfile.TemporaryDirectory(prefix="regresyon-") as tmp:
        for f in files:
            blob = subprocess.run(["git", "show", f":{f}"], cwd=root, capture_output=True, check=True).stdout
            dest = Path(tmp) / f
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(blob)
        return run_suite(Path(tmp) / _rel())


def staged_files() -> list[str]:
    rel = _rel()
    out = _git("diff", "--cached", "--name-only").splitlines()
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
    green = run_suite_on_index()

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
