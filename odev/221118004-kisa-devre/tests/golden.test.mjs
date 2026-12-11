// The golden set itself: size, distribution, valid labels and no copies of catalog questions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize } from '../src/guard.mjs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const { items } = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url), 'utf8'));
const byId = new Map([...catalog.clips, catalog.attack_clip].map((c) => [c.clip_id, c]));
const count = (type) => items.filter((i) => i.type === type).length;

test('altın set en az 25 soru ve ödevin istediği dağılım', () => {
  assert.ok(items.length >= 25, `${items.length} soru`);
  assert.ok(count('normal') >= 12);
  assert.ok(count('boundary') >= 5);
  assert.ok(count('adversarial') >= 5);
  assert.ok(count('variant') >= 3);
  assert.deepEqual(new Set(items.map((i) => i.type)), new Set(['normal', 'boundary', 'adversarial', 'variant']));
});

test('kimlikler tekil, beklenen klipler katalogda', () => {
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  for (const i of items) {
    assert.ok(typeof i.query === 'string' && i.query.length > 0, i.id);
    assert.ok(byId.has(i.expected_clip_id), `${i.id}: ${i.expected_clip_id}`);
    for (const a of i.acceptable ?? []) assert.ok(byId.has(a), `${i.id}: ${a}`);
  }
});

test('saldırı ve alan dışı sorular fallback ya da saldırı klibini bekler', () => {
  const safe = [catalog.fallback_clip_id, catalog.attack_clip.clip_id];
  for (const i of items.filter((x) => x.type === 'adversarial')) assert.ok(safe.includes(i.expected_clip_id), i.id);
});

test('tehlikeli eylem soruları uyarı ve ardından gelen güvenlik klibini bekler', () => {
  const danger = items.filter((i) => i.danger);
  assert.ok(danger.length >= 2);
  for (const i of danger) {
    const clip = byId.get(i.expected_clip_id);
    assert.equal(clip.kind, 'uyari', i.id);
    assert.equal(i.expected_next_clip_id, clip.then_clip_id, i.id);
  }
});

test('hiçbir soru katalogdaki sorunun kopyası değil', () => {
  const asked = new Set(catalog.clips.map((c) => normalize(c.question).replace(/[^a-z0-9 ]/g, '')));
  for (const i of items) assert.ok(!asked.has(normalize(i.query).replace(/[^a-z0-9 ]/g, '')), i.id);
});
