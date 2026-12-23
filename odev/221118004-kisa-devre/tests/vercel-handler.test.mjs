// Vercel functions use the Web Request/Response API. The same router and contract as the local server
// must answer there, and the model key must stay on the server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from './helpers/http.mjs';
import { createCatalogHandler, createRouteHandler } from '../src/vercel.mjs';
import { SECURITY_HEADERS } from '../src/server.mjs';

const CONTRACT = ['clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'next_clip_id', 'reason'];
const post = (body, init = {}) =>
  new Request('https://kisa-devre.example/api/route', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    ...init,
  });

test('POST /api/route: kural kararı, yalnız sözleşme alanları, güvenlik başlıkları', async () => {
  const handler = createRouteHandler({ catalog });
  const res = await handler(post({ query: 'Sigorta neden atar?' }));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) assert.equal(res.headers.get(k), v, k);
  const d = await res.json();
  assert.deepEqual(Object.keys(d).sort(), CONTRACT);
  assert.equal(d.clip_id, 'E09');
  assert.equal(d.layer, 'keyword');
});

test('model kararı fonksiyonda verilir; model hatası yedek klibe düşer', async () => {
  const seen = [];
  const llm = async ({ query }) => {
    seen.push(query);
    return '{"clip_id":"E24","reason":"ac dc"}';
  };
  const ok = await (await createRouteHandler({ catalog, llm })(post({ query: 'evdeki elektrikli düzenek tuhaf davranıyor' }))).json();
  assert.equal(ok.layer, 'llm');
  assert.equal(ok.clip_id, 'E24');
  assert.deepEqual(seen, ['evdeki elektrikli düzenek tuhaf davranıyor']);

  const broken = async () => {
    throw new Error('HTTP 429');
  };
  const fb = await (await createRouteHandler({ catalog, llm: broken })(post({ query: 'evdeki elektrikli düzenek tuhaf davranıyor' }))).json();
  assert.equal(fb.clip_id, catalog.fallback_clip_id);
  assert.equal(fb.fallback, true);
});

test('POST dışı 405, büyük gövde 413, bozuk JSON boş soru sayılır', async () => {
  const handler = createRouteHandler({ catalog });
  const get = await handler(new Request('https://kisa-devre.example/api/route'));
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');

  const big = await handler(post({ query: 'a'.repeat(5000) }));
  assert.equal(big.status, 413);

  const bad = await handler(post('{bozuk'));
  assert.equal(bad.status, 200);
  const d = await bad.json();
  assert.equal(d.layer, 'guard');
  assert.equal(d.clip_id, catalog.fallback_clip_id);
});

test('GET /catalog.json: katalog olduğu gibi, güvenlik başlıklarıyla; GET dışı 405', async () => {
  const handler = createCatalogHandler({ catalog });
  const res = await handler(new Request('https://kisa-devre.example/catalog.json'));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), catalog);
  assert.equal(res.headers.get('content-security-policy'), SECURITY_HEADERS['content-security-policy']);
  const put = await handler(new Request('https://kisa-devre.example/catalog.json', { method: 'PUT', body: '{}' }));
  assert.equal(put.status, 405);
});
