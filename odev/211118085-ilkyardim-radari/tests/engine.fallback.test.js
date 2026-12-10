// TDD davranış 1: LLM katalog dışı bir clip_id döndürürse sistem çökmez, FALLBACK_112 oynar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';

const catalog = JSON.parse(readFileSync(new URL('./fixtures/mini_catalog.json', import.meta.url)));

test('katalog dışı clip_id → fallback', async () => {
  const llm = async () => ({ clip_id: 'NON_EXISTENT_999', confidence: 0.99, reason: 'uydurdum' });
  const engine = createEngine({ catalog, llm });
  const r = await engine.decide('tamamen belirsiz bir soru');
  assert.equal(r.clip_id, 'FALLBACK_112');
  assert.equal(r.fallback, true);
  assert.equal(r.layer, 'fallback');
});

test('LLM hata fırlatırsa → fallback, çökme yok', async () => {
  const llm = async () => { throw new Error('API 500'); };
  const engine = createEngine({ catalog, llm });
  const r = await engine.decide('tamamen belirsiz bir soru');
  assert.equal(r.clip_id, 'FALLBACK_112');
  assert.equal(r.layer, 'fallback');
});

test('LLM zaman aşımına uğrarsa → fallback', async () => {
  const llm = () => new Promise(() => {}); // hiç dönmeyen istek
  const engine = createEngine({ catalog, llm, timeoutMs: 50 });
  const r = await engine.decide('tamamen belirsiz bir soru');
  assert.equal(r.clip_id, 'FALLBACK_112');
  assert.equal(r.layer, 'fallback');
});
