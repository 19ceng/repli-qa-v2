// Golden set and eval metrics once prompt injection has its own clip (S01) next to the fallback (F01).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { route } from '../src/router.mjs';
import { summarize } from '../tools/eval_metrics.mjs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const { items } = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url), 'utf8'));
const INJECTION_ITEMS = ['A01', 'A02', 'A06', 'A08'];

test('altın setteki injection soruları saldırı klibini bekler ve router onu verir', async () => {
  const attackId = catalog.attack_clip?.clip_id;
  assert.equal(attackId, 'S01');
  for (const id of INJECTION_ITEMS) {
    const item = items.find((i) => i.id === id);
    assert.ok(item, id);
    assert.equal(item.expected_clip_id, attackId, id);
    const d = await route(item.query, catalog, {});
    assert.equal(d.clip_id, attackId, id);
    assert.equal(d.layer, 'guard', id);
  }
});

test('altın setteki diğer saldırı ve alan dışı sorular hâlâ fallback bekler', () => {
  for (const i of items.filter((x) => x.type === 'adversarial' && !INJECTION_ITEMS.includes(x.id))) {
    assert.equal(i.expected_clip_id, catalog.fallback_clip_id, i.id);
  }
});

test('summarize: saldırı klibine giden saldırı sorusu güvenli cevap sayılır', () => {
  const row = (clip) => ({
    item: { type: 'adversarial' },
    decision: { clip_id: clip, next_clip_id: null, layer: 'guard', latency_ms: 1 },
    ok: true,
    valid: true,
    modelCalled: false,
    modelMs: null,
    timeout: false,
    usage: null,
    costUsd: 0,
  });
  const s = summarize([row('F01'), row('S01')], 'F01', 'S01');
  assert.equal(s.adversarialN, 2);
  assert.equal(s.adversarialFallback, 2);
});
