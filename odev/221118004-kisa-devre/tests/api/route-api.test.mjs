// API contract of the HTTP boundary: methods, limits, headers and error shapes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { catalog, ids, startApp, postRoute, writeEvidence } from '../helpers/http.mjs';

const CONTRACT = ['clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'next_clip_id', 'reason'];
let app;
before(async () => {
  app = await startApp(undefined);
});
after(async () => {
  await app.close();
  writeEvidence({ transport: 'HTTP/1.1 JSON (node:http)', operation: 'POST /api/route, GET /catalog.json' });
});

test('POST /api/route: JSON, önbelleğe alınmaz, sözleşme alanları', async () => {
  const { status, headers, body } = await postRoute(app.base, { query: 'pilin artısını eksisine bağlarsam ne olur' });
  assert.equal(status, 200);
  assert.match(headers.get('content-type'), /^application\/json/);
  assert.equal(headers.get('cache-control'), 'no-store');
  assert.deepEqual(Object.keys(body).sort(), CONTRACT);
  assert.equal(body.clip_id, 'E01');
  assert.equal(typeof body.latency_ms, 'number');
  assert.ok(body.confidence >= 0 && body.confidence <= 1);
});

test('GET /api/route 405 döner', async () => {
  const res = await fetch(`${app.base}/api/route`);
  assert.equal(res.status, 405);
  assert.deepEqual(await res.json(), { error: 'POST only' });
});

test('4 KB üstü gövde 413 döner', async () => {
  const { status, body } = await postRoute(app.base, { query: 'a'.repeat(5000) });
  assert.equal(status, 413);
  assert.deepEqual(body, { error: 'body too large' });
});

test('bozuk JSON veya eksik query koruma katmanında fallback olur', async () => {
  for (const raw of ['{bozuk', '{}', '{"query": 42}', '[]', 'null']) {
    const { status, body } = await postRoute(app.base, raw, true);
    assert.equal(status, 200, raw);
    assert.equal(body.clip_id, catalog.fallback_clip_id, raw);
    assert.equal(body.layer, 'guard', raw);
  }
});

test('bilinmeyen yol 404, katalog GET ile okunur', async () => {
  assert.equal((await fetch(`${app.base}/yok`)).status, 404);
  const res = await fetch(`${app.base}/catalog.json`);
  assert.equal(res.status, 200);
  const served = await res.json();
  assert.ok(served.clips.every((c) => ids.has(c.clip_id)));
});
