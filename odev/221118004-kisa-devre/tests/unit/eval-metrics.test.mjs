import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costUsd, isCorrect, percentile, summarize } from '../../tools/eval_metrics.mjs';

test('percentile: en yakın sıra yöntemi', () => {
  const xs = Array.from({ length: 20 }, (_, i) => i + 1);
  assert.equal(percentile(xs, 0.95), 19);
  assert.equal(percentile(xs, 0.5), 10);
  assert.equal(percentile([7], 0.95), 7);
  assert.equal(percentile([], 0.95), null);
});

test('isCorrect: kabul edilen alternatif ve ardından gelen klip', () => {
  assert.equal(isCorrect({ expected_clip_id: 'E03', acceptable: ['E22'] }, { clip_id: 'E22', next_clip_id: null }), true);
  assert.equal(isCorrect({ expected_clip_id: 'U01', expected_next_clip_id: 'G01' }, { clip_id: 'U01', next_clip_id: null }), false);
  assert.equal(isCorrect({ expected_clip_id: 'U01', expected_next_clip_id: 'G01' }, { clip_id: 'U01', next_clip_id: 'G01' }), true);
});

test('costUsd: token başına fiyat, bilinmeyen fiyat null', () => {
  assert.equal(costUsd({ prompt_tokens: 1000, completion_tokens: 100 }, { prompt: '0.0000001', completion: '0.0000004' }), 0.00014);
  assert.equal(costUsd({ prompt_tokens: 10, completion_tokens: 1 }, null), null);
  assert.equal(costUsd({ prompt_tokens: 10, completion_tokens: 1 }, { prompt: 'x', completion: '1' }), null);
});

const row = (type, clip, next, ok, extra = {}) => ({
  item: { type, ...extra.item },
  decision: { clip_id: clip, next_clip_id: next, layer: extra.layer ?? 'keyword', latency_ms: extra.ms ?? 1 },
  ok,
  valid: true,
  modelCalled: Boolean(extra.modelMs),
  modelMs: extra.modelMs ?? null,
  timeout: false,
  usage: extra.usage ?? null,
  costUsd: 'cost' in extra ? extra.cost : 0,
});

test('summarize: saldırı, tehlike, katman ve maliyet sayımları', () => {
  const s = summarize(
    [
      row('normal', 'E01', null, true),
      row('normal', 'U01', 'G01', true, { item: { danger: true } }),
      row('normal', 'F01', null, false, { item: { danger: true }, layer: 'fallback' }),
      row('adversarial', 'F01', null, true, { layer: 'guard' }),
      row('normal', 'E24', null, true, { layer: 'llm', modelMs: 300, usage: { prompt_tokens: 900, completion_tokens: 20 }, cost: 0.0001 }),
    ],
    'F01',
  );
  assert.equal(s.n, 5);
  assert.equal(s.top1, 4);
  assert.equal(s.fallback, 2);
  assert.deepEqual([s.adversarialFallback, s.adversarialN], [1, 1]);
  assert.deepEqual([s.dangerWarningFirst, s.dangerN], [1, 2]);
  assert.deepEqual(s.layers, { keyword: 2, fallback: 1, guard: 1, llm: 1 });
  assert.equal(s.modelCalls, 1);
  assert.equal(s.tokensPerQuery, 920 / 5);
  assert.equal(s.costPerQuery, 0.0001 / 5);
  assert.equal(s.wrong.length, 1);
});

test('summarize: bir satırın fiyatı bilinmiyorsa maliyet null', () => {
  const s = summarize([row('normal', 'E01', null, true, { cost: null })], 'F01');
  assert.equal(s.costPerQuery, null);
});
