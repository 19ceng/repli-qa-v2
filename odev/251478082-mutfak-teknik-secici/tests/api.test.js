import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHandler } from '../api/route.js';

function fakeRes() {
  const r = { statusCode: 0, headers: {}, body: '' };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; };
  r.end = (b) => { r.body = b || ''; };
  return r;
}

test('API: POST soru → katalog kaydı + katman + gecikme; anahtar yokken LLM kapalı', async () => {
  const h = makeHandler({ env: {} });
  const res = fakeRes();
  await h({ method: 'POST', body: { query: 'beşamel sos nasıl yapılır' } }, res);
  const d = JSON.parse(res.body);
  assert.equal(res.statusCode, 200);
  assert.equal(d.clip_id, 'BESAMEL_01');
  assert.equal(d.layer, 'keyword');
  assert.equal(typeof d.latency_ms, 'number');
  assert.equal(d.llm_enabled, false);
  assert.ok(!res.body.includes('OPENROUTER'));
});

test('API: GET 405, bozuk gövde fallback', async () => {
  const h = makeHandler({ env: {} });
  const r1 = fakeRes();
  await h({ method: 'GET' }, r1);
  assert.equal(r1.statusCode, 405);
  const r2 = fakeRes();
  await h({ method: 'POST', body: '{bozuk' }, r2);
  assert.equal(JSON.parse(r2.body).fallback, true);
});

test('API: anahtar tanımlıysa LLM mock fetch ile çağrılır, anahtar cevaba sızmaz', async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '{"clip_id":"BLANSLAMA_01","confidence":0.7}' } }], usage: { prompt_tokens: 700, completion_tokens: 9 } }) });
  const h = makeHandler({ env: { OPENROUTER_API_KEY: 'sk-or-gizli-deger', OPENROUTER_PRICE_IN_PER_M: '0.1', OPENROUTER_PRICE_OUT_PER_M: '0.4' }, fetchImpl });
  const res = fakeRes();
  await h({ method: 'POST', body: { query: 'misafir gelecek, sebzeleri güzel sunmak istiyorum ne yapayım' } }, res);
  const d = JSON.parse(res.body);
  assert.equal(d.layer, 'llm');
  assert.ok(d.usage.cost_usd > 0);
  assert.ok(!res.body.includes('sk-or-gizli-deger'));
});
