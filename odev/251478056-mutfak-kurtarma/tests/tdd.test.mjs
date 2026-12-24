// TDD (Sommerville 8.2): bu üç davranış, router yazılmadan ÖNCE test olarak yazıldı.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRouter, CONTRACT_KEYS } from '../src/router.mjs';
import { catalog, CATALOG_IDS } from './helpers.mjs';

const router = createRouter(catalog);

test('TDD-1: model katalog dışı bir clip_id döndürürse fallback klibi oynar', async () => {
  const model = async () => ({ clip_id: 'UYDURMA_99', confidence: 0.99 });
  const r = await router.route('dün akşam yaptığım güveç biraz tuhaf oldu', { model });
  assert.equal(r.fallback, true);
  assert.equal(r.clip_id, catalog.fallback.clip_id);
  assert.equal(r.layer, 'fallback');
  assert.equal(r.fallback_reason, 'gecersiz_clip_id');
});

test("TDD-2: boş girdi LLM'e gitmeden fallback'e düşer", async () => {
  let called = 0;
  const model = async () => { called += 1; return { clip_id: 'TUZ_01', confidence: 0.9 }; };
  for (const q of ['', '   ', '\n\t', null, undefined]) {
    const r = await router.route(q, { model });
    assert.equal(r.fallback, true);
    assert.equal(r.clip_id, catalog.fallback.clip_id);
    assert.equal(r.fallback_reason, 'bos_girdi');
  }
  assert.equal(called, 0, 'boş girdi için model çağrılmamalı');
});

test('TDD-3: üretim yasağı — cevapta katalog dışı içerik alanı yok, oynatılan her şey catalog.json kaydı', async () => {
  // Model "yardımsever" davranıp metin de üretse bile bu metin cevaba sızmamalı.
  const model = async () => ({ clip_id: 'KEK_01', confidence: 0.9, answer: 'Bence keke biraz daha un ekle…', recipe: '1 su bardağı un' });
  const queries = ['pilavım lapa oldu', 'çorbaya fazla tuz kaçtı', 'misafirlerim gelince tatlım bozuldu', 'bana tarif yaz', ''];
  for (const q of queries) {
    const r = await router.route(q, { model });
    for (const key of Object.keys(r)) assert.ok(CONTRACT_KEYS.includes(key), `sözleşme dışı alan: ${key}`);
    assert.ok(CATALOG_IDS.has(r.clip_id), `katalog dışı klip: ${r.clip_id}`);
    assert.ok(!JSON.stringify(r).includes('un ekle'), 'model metni cevaba sızdı');
    assert.ok(!JSON.stringify(r).includes('su bardağı'), 'model metni cevaba sızdı');
  }
});
