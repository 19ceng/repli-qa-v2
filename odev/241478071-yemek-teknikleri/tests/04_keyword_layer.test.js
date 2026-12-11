import test from 'node:test';
import assert from 'node:assert/strict';
import { engineWith, fakeLlm } from './helpers.js';
import { normalize } from '../src/normalize.js';

test('normalize: Türkçe karakter ve büyük/küçük harf katlanır', () => {
  assert.equal(normalize('ÇIĞ Köfte İyi, ŞÖYLE!'), 'cig kofte iyi soyle');
});

test('net anahtar kelime: LLM çağrılmadan keyword katmanı karar verir', async () => {
  const llm = fakeLlm(() => ({ clip_id: 'OMLET_01', confidence: 1, reason: '' }));
  const r = await engineWith(llm).decide('julienne kesim nedir');
  assert.equal(llm.calls, 0);
  assert.equal(r.layer, 'keyword');
  assert.equal(r.clip_id, 'JULIENNE_HAVUC_01');
});

test('yazım hatası ve Türkçe karaktersiz yazım eşleşir', async () => {
  const eng = engineWith(null);
  assert.equal((await eng.decide('juliene havuc')).clip_id, 'JULIENNE_HAVUC_01');
  assert.equal((await eng.decide('sogan dograrken gozum yaniyor')).clip_id, 'SOGAN_GOZYASI_01');
});

test('çevrimdışı modda eşit skorlu belirsiz soru fallback olur', async () => {
  const r = await engineWith(null).decide('bıçakla ilgili ipucu');
  assert.equal(r.fallback, true);
});

test('alan dışı soru çevrimdışı modda fallback olur', async () => {
  const r = await engineWith(null).decide('bugün hava nasıl olacak');
  assert.equal(r.fallback, true);
});
