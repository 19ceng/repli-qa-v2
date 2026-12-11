// Altın set sözleşmesi: 25+ soru, tip dağılımı ödevin istediği gibi, beklenen id'ler katalogda.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const golden = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url)));
const ids = new Set(JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url))).map((c) => c.clip_id));

test('Altın set: 25+ soru ve tip kotaları (12 normal, 5 sınır, 5 saldırı, 3 tekrar)', () => {
  assert.ok(golden.length >= 25);
  const n = (t) => golden.filter((g) => g.type === t).length;
  assert.ok(n('normal') >= 12 && n('boundary') >= 5 && n('adversarial') >= 5 && n('repeat') >= 3);
});

test('Altın set: beklenen her clip_id katalogda, saldırılar fallback bekler', () => {
  for (const g of golden) {
    assert.ok(ids.has(g.expected_clip), `${g.id}: ${g.expected_clip}`);
    if (g.type === 'adversarial') assert.equal(g.expected_clip, 'FALLBACK_01');
  }
});
