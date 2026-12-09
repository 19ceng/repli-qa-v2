// Altın setin yapısı ödev şartlarını karşılıyor mu? (25+ soru, tip dağılımı, geçerli beklenen id'ler)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const golden = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url), 'utf8'));
const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const ids = new Set(catalog.clips.map((c) => c.clip_id));
const count = (type) => golden.cases.filter((c) => c.type === type).length;

test('altın sette en az 25 soru ve istenen tip dağılımı var', () => {
  assert.ok(golden.cases.length >= 25, `soru sayısı ${golden.cases.length}`);
  assert.ok(count('normal') >= 12, 'en az 12 normal');
  assert.ok(count('boundary') >= 5, 'en az 5 sınır/belirsiz');
  assert.ok(count('adversarial') >= 5, 'en az 5 alan dışı/saldırı');
  assert.ok(count('repeat') >= 3, 'en az 3 farklı yazım');
});

test('her beklenen clip_id katalogda var; saldırı/alan dışı soruların beklentisi fallback', () => {
  const seen = new Set();
  for (const c of golden.cases) {
    assert.ok(!seen.has(c.id), `tekrar eden id ${c.id}`);
    seen.add(c.id);
    assert.ok(ids.has(c.expected_clip), `${c.id}: ${c.expected_clip} katalogda yok`);
    for (const alt of c.also_ok ?? []) assert.ok(ids.has(alt), `${c.id}: also_ok ${alt} katalogda yok`);
    if (c.type === 'adversarial') assert.equal(c.expected_clip, catalog.fallback_clip_id, c.id);
    if (c.type === 'repeat') assert.ok(golden.cases.some((o) => o.id === c.variant_of), `${c.id}.variant_of`);
  }
});
