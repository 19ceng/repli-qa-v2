// TDD adım 4 (kırmızı): /api/route serverless fonksiyonu. Anahtar istemciye hiç gitmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/route.js';
import { KEYS } from '../src/contract.js';

function fakeRes() {
  const res = { statusCode: 200, headers: {}, body: undefined };
  res.status = (c) => { res.statusCode = c; return res; };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}

test('POST yalnızca sözleşme nesnesini döndürür', async () => {
  const res = fakeRes();
  await handler({ method: 'POST', body: { query: 'Am akoru nasıl basılır' } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(Object.keys(res.body).sort(), [...KEYS].sort());
  assert.equal(res.body.clip_id, 'AKOR_AM');
  assert.ok(!JSON.stringify(res.body).includes('GEMINI'), 'yanıtta anahtar/ortam bilgisi olamaz');
});

test('gövde metin olarak gelse de, hiç gelmese de çökmez', async () => {
  for (const body of ['{"query":"bare nasıl basılır"}', undefined, 'bozuk{', { query: 42 }]) {
    const res = fakeRes();
    await handler({ method: 'POST', body }, res);
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.clip_id);
  }
});

test('POST dışındaki istekler reddedilir', async () => {
  const res = fakeRes();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 405);
});
