// Keyword layer: clear questions are answered in milliseconds without the LLM;
// weak or tied matches are handed to the LLM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/engine.js';
import { scoreClips } from '../src/keyword.js';
import { normalize } from '../src/normalize.js';
import { catalog, fakeSelector } from './helpers.js';

test('normalize folds Turkish characters and punctuation', () => {
  assert.equal(normalize("İCRA dosyası, ŞİFRE'yi değiştir!"), 'icra dosyasi sifre yi degistir');
});

test('clear keyword hit is decided by the keyword layer, LLM not called', async () => {
  const llm = fakeSelector({ clip_id: 'QR_KOD_01' });
  const r = await createEngine({ catalog, selector: llm }).decide('Kargo SMS i geldi, teslim edilemedi diyor');
  assert.equal(r.clip_id, 'KARGO_SMS_01');
  assert.equal(r.layer, 'keyword');
  assert.equal(llm.calls.length, 0);
});

test('works without Turkish characters', async () => {
  const r = await createEngine({ catalog }).decide('icra takibi var diye hukuk burosundan mesaj geldi');
  assert.equal(r.clip_id, 'ICRA_SMS_01');
  assert.equal(r.layer, 'keyword');
});

test('short tags only match whole words ("sim" must not match "simdi")', () => {
  const scores = scoreClips(normalize('şimdi ne yapacağım'), catalog.clips);
  assert.equal(scores.find((s) => s.clip_id === 'SIM_KART_01')?.score ?? 0, 0);
});

test('no keyword hit -> goes to the LLM', async () => {
  const llm = fakeSelector({ clip_id: 'SES_KLONLAMA_01', reason: 'ses' });
  const r = await createEngine({ catalog, selector: llm }).decide('Telefonda tanıdık gelen biri beni çok korkuttu');
  assert.equal(llm.calls.length, 1);
  assert.equal(r.layer, 'llm');
});

test('LLM prompt input holds only query + clip_id/title/tags', async () => {
  const llm = fakeSelector({ clip_id: 'FALLBACK_01' });
  await createEngine({ catalog, selector: llm }).decide('Bugün bana çok garip bir şey oldu');
  const { query, options } = llm.calls[0];
  assert.equal(typeof query, 'string');
  for (const o of options) assert.deepEqual(Object.keys(o).sort(), ['clip_id', 'tags', 'title']);
});

test('keyword-only mode returns best weak match or fallback, never calls an LLM', async () => {
  const engine = createEngine({ catalog, mode: 'keyword' });
  assert.equal((await engine.decide('qr')).clip_id, 'QR_KOD_01');
  assert.equal((await engine.decide('Galatasaray dün kaç kaç bitti?')).clip_id, 'FALLBACK_01');
});
