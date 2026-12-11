// TDD davranış 1: katalog dışı clip_id döndüğünde fallback devreye girer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineWith, fakeLlm, catalog, AMBIGUOUS_Q } from './helpers.js';

test('LLM katalogda olmayan clip_id döndürürse fallback klibi oynar', async () => {
  const llm = fakeLlm(() => ({ clip_id: 'UYDURMA_KLIP_99', confidence: 0.99, reason: 'x' }));
  const eng = engineWith(llm);
  const r = await eng.decide(AMBIGUOUS_Q);
  assert.equal(llm.calls, 1, 'belirsiz soru LLM katmanına gitmeli');
  assert.equal(r.fallback, true);
  assert.equal(r.layer, 'fallback');
  assert.equal(r.clip_id, eng.fallbackClipId);
  assert.ok(catalog.some((c) => c.clip_id === r.clip_id));
});

test('LLM fallback klibini (veya NONE) seçmeye çalışırsa da fallback kalır', async () => {
  const eng = engineWith(fakeLlm(() => ({ clip_id: 'NONE', confidence: 0.1, reason: 'yok' })));
  const r = await eng.decide(AMBIGUOUS_Q);
  assert.equal(r.layer, 'fallback');
});

test('LLM hata fırlatırsa sistem çökmez, fallback döner', async () => {
  const eng = engineWith(fakeLlm(() => { throw new Error('api down'); }));
  const r = await eng.decide(AMBIGUOUS_Q);
  assert.equal(r.fallback, true);
  assert.match(r.reason, /llm_error/);
});

test('LLM zaman aşımına uğrarsa fallback döner', async () => {
  const eng = engineWith(fakeLlm(() => new Promise(() => {})), { llmTimeoutMs: 30 });
  const r = await eng.decide(AMBIGUOUS_Q);
  assert.equal(r.fallback, true);
  assert.match(r.reason, /timeout/);
});
