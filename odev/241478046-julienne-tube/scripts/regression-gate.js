#!/usr/bin/env node
// Regresyon kapısı — commit-msg kancası tarafından her commit'te çalıştırılır.
//
// Kural 1 (normal commit): TÜM test takımı yeşil olmalı, yoksa commit reddedilir.
// Kural 2 (TDD kırmızı commit, mesajı "test(red):" ile başlar):
//   - commit yalnızca tests/ altındaki dosyaları içerebilir (kod yok),
//   - eklenen/değişen test dosyaları gerçekten KIRMIZI olmalı (sahte kırmızı yok),
//   - geri kalan bütün testler YEŞİL kalmalı (regresyon yok).
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const msgFile = process.argv[2];
const subject = msgFile ? readFileSync(msgFile, 'utf8').split('\n')[0] : '';

function run(files) {
  if (files.length === 0) return { ok: true, out: '' };
  const r = spawnSync(process.execPath, ['--test', ...files], { cwd: root, encoding: 'utf8' });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
}
const tail = (s) => s.split('\n').slice(-25).join('\n');

const staged = execFileSync('git', ['diff', '--cached', '--name-only', '--relative', '--diff-filter=ACMR'], { cwd: root, encoding: 'utf8' })
  .split('\n').filter(Boolean);
const allTests = readdirSync(join(root, 'tests')).filter((f) => f.endsWith('.test.js')).map((f) => `tests/${f}`);

if (subject.startsWith('test(red)')) {
  const nonTest = staged.filter((f) => !f.startsWith('tests/'));
  if (nonTest.length) {
    console.error(`✖ test(red) commit'i yalnızca tests/ içerebilir. Fazladan: ${nonTest.join(', ')}`);
    process.exit(1);
  }
  const redFiles = staged.filter((f) => f.endsWith('.test.js'));
  if (!redFiles.length) { console.error('✖ test(red) commit\'inde yeni/değişen test dosyası yok.'); process.exit(1); }
  const others = run(allTests.filter((f) => !redFiles.includes(f)));
  if (!others.ok) { console.error('✖ Regresyon: mevcut testler kırıldı.\n' + tail(others.out)); process.exit(1); }
  const red = run(redFiles);
  if (red.ok) { console.error('✖ test(red) dendi ama yeni testler zaten geçiyor — sahte kırmızı.'); process.exit(1); }
  console.log(`✔ TDD kırmızı adım: ${redFiles.join(', ')} kırmızı, diğer ${allTests.length - redFiles.length} test dosyası yeşil.`);
  process.exit(0);
}

const all = run(allTests);
if (!all.ok) { console.error('✖ Test takımı kırmızı — commit reddedildi.\n' + tail(all.out)); process.exit(1); }
console.log(`✔ Regresyon kapısı: ${allTests.length} test dosyasının tamamı yeşil.`);
