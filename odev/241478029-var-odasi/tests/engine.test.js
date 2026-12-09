// Karar motoru davranışları (TDD). Her davranış önce kırmızı test olarak commit'lendi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decide } from '../src/engine.js';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const FALLBACK = catalog.fallback_clip_id;

// LLM yerine geçen casus: kaç kez ve hangi istekle çağrıldığını kaydeder.
function spyLlm(result) {
  const fn = async (request) => {
    fn.calls.push(request);
    return typeof result === 'function' ? result(request) : result;
  };
  fn.calls = [];
  return fn;
}

test('B1: boş girdi LLM\'e gitmeden yedek klibe düşer', { todo: 'RED: engine henüz yok' }, async () => {
  for (const q of ['', '   ', '\n\t ', null, undefined, 'a']) {
    const llm = spyLlm({ clip_id: 'OFSAYT_NEDIR', confidence: 0.9, reason: 'x' });
    const r = await decide(q, { catalog, llm });
    assert.equal(r.clip_id, FALLBACK, `girdi: ${JSON.stringify(q)}`);
    assert.equal(r.fallback, true);
    assert.equal(r.layer, 'fallback');
    assert.equal(llm.calls.length, 0, 'LLM çağrılmamalı');
  }
});
