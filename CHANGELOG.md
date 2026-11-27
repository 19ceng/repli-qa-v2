# CHANGELOG

Bu proje [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/) biçimini izler.

## [0.2.0] - 2026-11-27
### Eklendi
- `examples/akademi-lab/` eklendi: 100 klip, 13 kategori, transkriptler ve bekleme döngüsüyle çalışan referans örnek.

## [0.1.0] - 2026-11-27
### Eklendi
- `repli-qa` kamu reposu temel yapısı kuruldu (`README.md`, `AGENTS.md`, `KANBAN.md`, `TODO.md`, `WALKTHROUGH.md`, `LEADERBOARD.md`).
- `odev/` teslim dizini ve referans örnek (`odev/000000000-hackertubes-ornek/`) eklendi.
- `.github/workflows/validate-pr.yml` ve `.github/scripts/evaluate_pr.py`: Deterministik PR doğrulama, gizli anahtar taraması, otomatik puanlı PR geri bildirim yorumu ve otomatik merge akışı kuruldu.
- `.github/workflows/score.yml` ve `.github/scripts/update_leaderboard.py`: Merge edilen ödevlerden otomatik `LEADERBOARD.md` ve `scoring/results.json` üretimi eklendi.
