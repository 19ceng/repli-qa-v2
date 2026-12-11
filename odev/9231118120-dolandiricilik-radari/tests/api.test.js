// The Vercel function must always answer 200 with the JSON contract, whatever it receives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/decide.js';

function call(req) {
  return new Promise((resolve) => {
    const res = {
      headers: {},
      statusCode: 200,
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      status(c) { this.statusCode = c; return this; },
      json(body) { resolve({ status: this.statusCode, body, headers: this.headers }); },
    };
    handler(req, res);
  });
}

test('POST with a clear question -> keyword decision', async () => {
  const { status, body } = await call({ method: 'POST', body: { q: 'Kargo SMS i geldi, teslim edilemedi diyor' }, query: {} });
  assert.equal(status, 200);
  assert.equal(body.clip_id, 'KARGO_SMS_01');
  assert.ok(body.clip.start_s >= 0);
});

test('GET ?q= works and odd bodies never crash', async () => {
  assert.equal((await call({ method: 'GET', query: { q: 'icra takibi hukuk bürosu' } })).body.clip_id, 'ICRA_SMS_01');
  assert.equal((await call({ method: 'POST', body: '{"q": 42}', query: {} })).body.clip_id, 'FALLBACK_01');
  assert.equal((await call({ method: 'POST', body: 'not json', query: {} })).body.clip_id, 'FALLBACK_01');
});

test('other methods -> 405', async () => {
  assert.equal((await call({ method: 'DELETE', query: {} })).status, 405);
});
