"""Regresyon kapısı: her commit'ten önce TÜM test takımını çalıştırır.

Git kancası (tools/git-hooks/commit-msg) tarafından çağrılır; elle de çalışır:
    python tools/regresyon.py            # sadece raporla
    python tools/regresyon.py <msgfile>  # kanca modu: kırmızıysa commit'i reddet

Kural:
- Normal commit: tests/test_*.py dosyalarının HEPSİ yeşil olmalı.
- "test(red): ..." ile başlayan TDD commit'i: yalnızca bu commit'te YENİ eklenen
  (git'e ilk kez giren) test dosyaları kırmızı olabilir; en az biri gerçekten
  kırmızı olmalı (yeşil bir "kırmızı test" TDD sayılmaz). Eski testlerin hepsi yeşil kalmalı.
"""
import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent


def test_dosyalari() -> list[Path]:
    return sorted((KOK / "tests").glob("test_*.py"))


def calistir(dosya: Path) -> bool:
    """Tek test dosyasını ayrı süreçte çalıştırır; yeşilse True."""
    r = subprocess.run(
        [sys.executable, "-m", "unittest", "discover", "-s", "tests", "-p", dosya.name],
        cwd=KOK, capture_output=True, text=True, encoding="utf-8", errors="replace")
    ozet = (r.stderr.strip().splitlines() or ["?"])[-1]
    print(f"  {'YEŞİL ' if r.returncode == 0 else 'KIRMIZI'}  {dosya.name}  ({ozet})")
    return r.returncode == 0


def yeni_eklenen_testler() -> set[str]:
    """Bu commit'te index'e ilk kez eklenen test dosyalarının adları."""
    r = subprocess.run(["git", "diff", "--cached", "--name-only", "--diff-filter=A",
                        "--relative", "--", "tests"],
                       cwd=KOK, capture_output=True, text=True)
    return {Path(p).name for p in r.stdout.split()}


def main() -> int:
    mesaj = ""
    if len(sys.argv) > 1:
        mesaj = Path(sys.argv[1]).read_text(encoding="utf-8", errors="replace").strip()
    kirmizi_commit = mesaj.startswith("test(red)")

    print("Regresyon kapısı: tüm test takımı çalışıyor...")
    kirmizilar = {d.name for d in test_dosyalari() if not calistir(d)}

    if not kirmizi_commit:
        if kirmizilar:
            print(f"\nREDDEDİLDİ: kırmızı test var: {sorted(kirmizilar)}")
            return 1
        print("\nTüm takım yeşil. Commit'e izin verildi.")
        return 0

    yeniler = yeni_eklenen_testler()
    eskiler_kirmizi = kirmizilar - yeniler
    if eskiler_kirmizi:
        print(f"\nREDDEDİLDİ: TDD commit'inde ESKİ test kırıldı (regresyon): {sorted(eskiler_kirmizi)}")
        return 1
    if not kirmizilar:
        print("\nREDDEDİLDİ: 'test(red)' commit'i ama yeni test zaten yeşil. TDD'de test önce kırmızı olmalı.")
        return 1
    print(f"\nTDD kırmızı adımı: yalnızca yeni test(ler) kırmızı {sorted(kirmizilar)}; "
          "eski takım yeşil. Commit'e izin verildi.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
