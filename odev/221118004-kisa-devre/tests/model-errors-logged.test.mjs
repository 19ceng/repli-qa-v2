// On the live site every model call failed in ~100 ms and the reason was invisible:
// the router turns any model error into the fallback clip. The server log must say why
// (HTTP status + provider message), and must never contain the API key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLlm } from '../src/llm.mjs';
import { createRouteHandler } from '../src/vercel.mjs';
import { catalog, VAGUE } from './helpers/http.mjs';

const KEY = 'secret-test-key-123';
const failingFetch = (status, body) => async () => new Response(body, { status, headers: { 'content-type': 'application/json' } });

test('model HTTP hatası durum kodunu ve sağlayıcının mesajını taşır, anahtarı taşımaz', async () => {
  const body = JSON.stringify([{ error: { code: 400, message: `API key not valid: ${KEY}`, status: 'INVALID_ARGUMENT' } }]);
  const llm = createLlm({ apiKey: KEY, model: 'm', baseUrl: 'https://llm.example/v1', fetch: failingFetch(400, body) });
  await assert.rejects(llm({ query: VAGUE, catalog }), (err) => {
    assert.match(err.message, /HTTP 400/);
    assert.match(err.message, /API key not valid/);
    assert.doesNotMatch(err.message, new RegExp(KEY));
    return true;
  });

  const plain = createLlm({ apiKey: KEY, model: 'm', baseUrl: 'https://llm.example/v1', fetch: failingFetch(503, 'x'.repeat(5000)) });
  await assert.rejects(plain({ query: VAGUE, catalog }), (err) => {
    assert.match(err.message, /HTTP 503/);
    assert.ok(err.message.length <= 400, `mesaj çok uzun: ${err.message.length}`);
    return true;
  });
});

test('Vercel fonksiyonu model hatasını sunucu loguna yazar; kullanıcı yine yedek klibi alır', async () => {
  const logs = [];
  const llm = async () => {
    throw new Error('model HTTP 400: API key not valid');
  };
  const handler = createRouteHandler({ catalog, llm, log: (...a) => logs.push(a.join(' ')) });
  const res = await handler(new Request('https://x.example/api/route', { method: 'POST', body: JSON.stringify({ query: VAGUE }) }));
  const d = await res.json();
  assert.equal(d.clip_id, catalog.fallback_clip_id);
  assert.equal(d.reason, 'model hatası');
  assert.equal(logs.length, 1);
  assert.match(logs[0], /HTTP 400: API key not valid/);
});
