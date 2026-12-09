// HTTP sözleşmesi: POST /api/decide (Vercel fonksiyonu ve yerel sunucu aynı handler'ı kullanır).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleDecide } from '../src/handler.js';
import { loadCatalog } from '../src/catalog.js';

const RED = 'RED: handler henüz yok';
const URL_ = 'http://localhost/api/decide';
const post = (body, raw = false) =>
  new Request(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ? body : JSON.stringify(body) });

test('B9: POST /api/decide sözleşmeye uygun JSON döner (anahtar istemciye gitmez)', { todo: RED }, async () => {
  const catalog = loadCatalog();
  const res = await handleDecide(post({ query: 'tekmelik takmak zorunlu mu' }), { catalog, llm: null });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const body = await res.json();
  assert.deepEqual(Object.keys(body).sort(), ['clip', 'clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'reason', 'usage']);
  assert.equal(body.clip_id, 'TEKMELIK');
  assert.equal(body.layer, 'keyword');
  assert.ok(!JSON.stringify(body).toLowerCase().includes('api_key'));
});

test('B9: bozuk JSON, boş gövde ya da yanlış tip çökertmez: yedek klip döner', { todo: RED }, async () => {
  const catalog = loadCatalog();
  for (const req of [post('{bozuk', true), post('', true), post({ query: 42 }), post({ soru: 'yanlış alan' })]) {
    const res = await handleDecide(req, { catalog, llm: null });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.clip_id, catalog.fallback_clip_id);
  }
});

test('B9: GET sağlık bilgisi verir, diğer metotlar 405 döner', { todo: RED }, async () => {
  const catalog = loadCatalog();
  const health = await handleDecide(new Request(URL_), { catalog, llm: null });
  assert.equal(health.status, 200);
  const h = await health.json();
  assert.equal(h.ok, true);
  assert.equal(h.clips, catalog.clips.length);
  assert.equal(h.llm, false);
  const put = await handleDecide(new Request(URL_, { method: 'PUT' }), { catalog, llm: null });
  assert.equal(put.status, 405);
});

test('B9: mode=keyword isteği LLM\'i atlar (arayüzdeki yönlendirici seçimi)', { todo: RED }, async () => {
  const catalog = loadCatalog();
  let called = 0;
  const llm = async () => { called++; return { clip_id: 'TEKMELIK', confidence: 1, reason: 'x' }; };
  const res = await handleDecide(post({ query: 'dün akşamki maçta hakemin kararını anlamadım', mode: 'keyword' }), { catalog, llm });
  const body = await res.json();
  assert.equal(called, 0);
  assert.equal(body.clip_id, catalog.fallback_clip_id);
});
