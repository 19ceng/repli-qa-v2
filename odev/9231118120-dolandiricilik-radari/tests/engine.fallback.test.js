// TDD behaviour 1: an out-of-catalog clip_id (or any LLM failure) must end in the fallback clip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/engine.js';
import { catalog, fakeSelector, VAGUE } from './helpers.js';

test('LLM returns a clip_id that is not in the catalog -> FALLBACK_01', async () => {
  const engine = createEngine({ catalog, selector: fakeSelector({ clip_id: 'HACK_99', reason: 'x' }) });
  const r = await engine.decide(VAGUE);
  assert.equal(r.clip_id, 'FALLBACK_01');
  assert.equal(r.fallback, true);
  assert.equal(r.layer, 'fallback');
});

test('LLM throws (API error) -> FALLBACK_01, no crash', async () => {
  const engine = createEngine({ catalog, selector: fakeSelector(() => { throw new Error('HTTP 500'); }) });
  const r = await engine.decide(VAGUE);
  assert.equal(r.clip_id, 'FALLBACK_01');
  assert.equal(r.fallback, true);
});

test('LLM slower than the timeout -> FALLBACK_01', async () => {
  const slow = fakeSelector(() => new Promise((res) => setTimeout(() => res({ clip_id: 'KARGO_SMS_01' }), 500)));
  const engine = createEngine({ catalog, selector: slow, timeoutMs: 50 });
  const r = await engine.decide(VAGUE);
  assert.equal(r.clip_id, 'FALLBACK_01');
  assert.equal(r.fallback, true);
});

test('LLM returns garbage (no clip_id) -> FALLBACK_01', async () => {
  const engine = createEngine({ catalog, selector: fakeSelector('not json at all') });
  const r = await engine.decide(VAGUE);
  assert.equal(r.clip_id, 'FALLBACK_01');
});

test('no selector configured (no API key) -> FALLBACK_01 instead of crashing', async () => {
  const engine = createEngine({ catalog, selector: null });
  const r = await engine.decide(VAGUE);
  assert.equal(r.clip_id, 'FALLBACK_01');
});

test('valid in-catalog clip_id from LLM is accepted with layer "llm"', async () => {
  const engine = createEngine({ catalog, selector: fakeSelector({ clip_id: 'QR_KOD_01', reason: 'qr' }) });
  const r = await engine.decide(VAGUE);
  assert.equal(r.clip_id, 'QR_KOD_01');
  assert.equal(r.layer, 'llm');
  assert.equal(r.fallback, false);
});
