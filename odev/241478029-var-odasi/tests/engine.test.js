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

test('B1: boş girdi LLM\'e gitmeden yedek klibe düşer', async () => {
  for (const q of ['', '   ', '\n\t ', null, undefined, 'a']) {
    const llm = spyLlm({ clip_id: 'OFSAYT_NEDIR', confidence: 0.9, reason: 'x' });
    const r = await decide(q, { catalog, llm });
    assert.equal(r.clip_id, FALLBACK, `girdi: ${JSON.stringify(q)}`);
    assert.equal(r.fallback, true);
    assert.equal(r.layer, 'fallback');
    assert.equal(llm.calls.length, 0, 'LLM çağrılmamalı');
  }
});

// Anahtar kelime içermeyen, LLM'e gitmesi gereken belirsiz bir soru.
const AMBIGUOUS = 'dün akşamki maçta hakemin verdiği kararı hiç anlamadım';

test('B2: LLM katalog dışı clip_id döndürürse yedek klip oynar', { todo: 'RED: LLM çıktısı doğrulanmıyor' }, async () => {
  const bad = [
    { clip_id: 'HACK_01', confidence: 0.99, reason: 'uydurma id' },
    { clip_id: 'ofsayt_nedir', confidence: 0.9, reason: 'küçük harf' },
    { clip_id: '', confidence: 0.9, reason: 'boş' },
    { confidence: 0.9, reason: 'clip_id yok' },
    'OFSAYT_NEDIR dedim ama JSON değil',
    null,
  ];
  for (const out of bad) {
    const llm = spyLlm(out);
    const r = await decide(AMBIGUOUS, { catalog, llm });
    assert.equal(llm.calls.length, 1, 'belirsiz soru LLM\'e gitmeli');
    assert.equal(r.clip_id, FALLBACK, `LLM çıktısı: ${JSON.stringify(out)}`);
    assert.equal(r.fallback, true);
    assert.equal(r.layer, 'fallback');
  }
  // Kontrol: geçerli id kabul edilir.
  const ok = await decide(AMBIGUOUS, { catalog, llm: spyLlm({ clip_id: 'VAR_ACIK_NET_HATA', confidence: 0.7, reason: 'VAR' }) });
  assert.equal(ok.clip_id, 'VAR_ACIK_NET_HATA');
  assert.equal(ok.layer, 'llm');
  assert.equal(ok.fallback, false);
});
