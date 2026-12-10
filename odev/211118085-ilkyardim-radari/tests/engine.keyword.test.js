// Davranış 4: deterministik keyword katmanı. Açık eşleşmede LLM'e gidilmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { keywordMatch } from '../src/keyword.js';

const catalog = JSON.parse(readFileSync(new URL('./fixtures/mini_catalog.json', import.meta.url)));

function spyLLM(id = 'YANIK') {
  const spy = async () => { spy.calls++; return { clip_id: id, confidence: 0.7, reason: 'llm' }; };
  spy.calls = 0;
  return spy;
}

const CASES = [
  ['Burnum durmadan kanıyor', 'BURUN_KANAMASI'],
  ['burnum kaniyor napcam', 'BURUN_KANAMASI'],        // Türkçe karaktersiz
  ['Elimi fırında YAKTIM', 'YANIK'],
  ['parmağımda derin bir kesik var, kanıyor', 'KANAMA_DIS'],
];

for (const [q, expected] of CASES) {
  test(`keyword: "${q}" → ${expected}, LLM çağrılmaz`, async () => {
    const llm = spyLLM('KANAMA_DIS');
    const r = await createEngine({ catalog, llm }).decide(q);
    assert.equal(r.clip_id, expected);
    assert.equal(r.layer, 'keyword');
    assert.equal(llm.calls, 0);
    assert.ok(r.confidence > 0 && r.confidence <= 1);
  });
}

test('eşleşme yok → LLM katmanına geçer', async () => {
  const llm = spyLLM('YANIK');
  const r = await createEngine({ catalog, llm }).decide('mutfakta bir kaza oldu ne yapayım');
  assert.equal(llm.calls, 1);
  assert.equal(r.layer, 'llm');
  assert.equal(r.clip_id, 'YANIK');
});

test('beraberlik → LLM karar verir', () => {
  const m = keywordMatch('yanik ve kanama', catalog);
  assert.equal(m.decided, false);
});

test('kelime-başı eşleşme: "kesik" "keşke" içinde aranmaz, tag kelimenin başında olmalı', () => {
  const m = keywordMatch('bilmiyorum ki keske sorsaydim', catalog);
  assert.equal(m.decided, false);
  assert.equal(m.best, null);
});

test('keywordOnly modu: eşleşme yoksa LLM yerine fallback', async () => {
  const llm = spyLLM('YANIK');
  const r = await createEngine({ catalog, llm, keywordOnly: true }).decide('mutfakta bir kaza oldu');
  assert.equal(llm.calls, 0);
  assert.equal(r.clip_id, 'FALLBACK_112');
});
