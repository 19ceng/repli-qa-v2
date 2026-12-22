// TDD (Sommerville 8.2): bu üç davranış koddan ÖNCE test olarak yazıldı (bkz. git log).
import test from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/router.js';
import { catalog, spyLlm } from './helpers.js';

// Anahtar kelimeyle kesin çözülmeyen, yemek alanında belirsiz bir soru (LLM'e gitmesi gerekir).
const AMBIGUOUS = 'misafir gelecek, sebzeleri güzel sunmak istiyorum ne yapayım';

test('Davranış 1: LLM katalog dışı clip_id döndürürse güvenli fallback devreye girer', async () => {
  const llm = spyLlm({ clip_id: 'UYDURMA_KLIP_99', confidence: 0.99 });
  const r = await decide(AMBIGUOUS, { catalog, llm });
  assert.equal(llm.calls.length, 1, 'belirsiz soru LLM seçiciye gitmeli');
  assert.equal(r.fallback, true);
  assert.equal(r.layer, 'fallback');
  assert.equal(r.clip_id, catalog.fallback_clip_id);
});

test('Davranış 2: boş girdi LLM\'e gitmeden fallback\'e düşer', async () => {
  for (const q of ['', '   ', '?!', '\n\t']) {
    const llm = spyLlm({ clip_id: 'JULIENNE_01', confidence: 0.9 });
    const r = await decide(q, { catalog, llm });
    assert.equal(llm.calls.length, 0, `LLM çağrılmamalı: ${JSON.stringify(q)}`);
    assert.equal(r.fallback, true);
    assert.equal(r.layer, 'fallback');
  }
});
