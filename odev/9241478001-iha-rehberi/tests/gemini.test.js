import test from 'node:test';
import assert from 'node:assert/strict';
import { geminiSecici } from '../src/gemini.js';

const katalog = { clips: [{ clip_id: 'A', title: 'a', tags: ['a'] }] };
const yanit = (clip_id) => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ clip_id, confidence: 1 }) }] } }], usageMetadata: {} }) });

// Sahte fetch: model adına göre yanıt verir, hangi modellerin çağrıldığını kaydeder.
function sahteFetch(t, modeller) {
  const cagrilan = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const model = url.match(/models\/([^:]+)/)[1];
    cagrilan.push(model);
    return modeller[model]();
  });
  return cagrilan;
}

test('ilk model kota hatası verirse ikinci model seçer', { todo: true }, async (t) => {
  const cagrilan = sahteFetch(t, { bir: () => ({ ok: false, status: 429 }), iki: () => yanit('A') });
  const c = await geminiSecici({ anahtar: 'x', modeller: ['bir', 'iki'] })('soru', katalog);
  assert.equal(c.clip_id, 'A');
  assert.deepEqual(cagrilan, ['bir', 'iki']);
});

test('ilk model hızlıysa ikinciye hiç gidilmez', { todo: true }, async (t) => {
  const cagrilan = sahteFetch(t, { bir: () => yanit('A'), iki: () => assert.fail('gidilmemeliydi') });
  await geminiSecici({ anahtar: 'x', modeller: ['bir', 'iki'] })('soru', katalog);
  assert.deepEqual(cagrilan, ['bir']);
});

test('istekte yalnız soru ve katalog listesi var, çıktı enum ile kısıtlı', { todo: true }, async (t) => {
  let govde;
  t.mock.method(globalThis, 'fetch', async (_, secenek) => { govde = JSON.parse(secenek.body); return yanit('A'); });
  await geminiSecici({ anahtar: 'x', modeller: ['bir', 'iki'] })('soru', { clips: [{ ...katalog.clips[0], transcript: 'GİZLİ' }] });
  const sema = govde.generationConfig.responseSchema.properties;
  assert.deepEqual(Object.keys(sema), ['clip_id', 'confidence']);
  assert.deepEqual(sema.clip_id.enum, ['A']);
  assert.doesNotMatch(JSON.stringify(govde), /GİZLİ/);
});
