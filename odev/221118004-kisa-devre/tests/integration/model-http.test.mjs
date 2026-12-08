// Integration: router + model client + app server talking real HTTP to an OpenAI-compatible endpoint.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createLlm } from '../../src/llm.mjs';
import { route } from '../../src/router.mjs';
import { catalog, VAGUE, startFakeModel, startApp, chatReply, postRoute } from '../helpers/http.mjs';

const closers = [];
after(() => Promise.all(closers.map((c) => c())));

test('model uç noktasına giden gerçek istek ve dönen karar', async () => {
  const model = await startFakeModel((req, body, res) => chatReply(res, '{"clip_id":"E24","reason":"ac ve dc farkı"}'));
  closers.push(model.close);
  const llm = createLlm({ apiKey: 'k', model: 'm', baseUrl: `${model.base}/v1/`, timeoutMs: 1000 });

  const d = await route(VAGUE, catalog, { llm });
  assert.equal(d.clip_id, 'E24');
  assert.equal(d.layer, 'llm');
  assert.equal(d.reason, 'ac ve dc farkı');

  assert.equal(model.requests.length, 1);
  const r = model.requests[0];
  assert.equal(r.method, 'POST');
  assert.equal(r.url, '/v1/chat/completions');
  assert.equal(r.headers.authorization, 'Bearer k');
  assert.equal(r.body.response_format.type, 'json_schema');
});

test('anahtar kelime katmanı karar verirse model hiç çağrılmaz', async () => {
  const model = await startFakeModel((req, body, res) => chatReply(res, '{"clip_id":"E24","reason":"x"}'));
  closers.push(model.close);
  const llm = createLlm({ apiKey: 'k', model: 'm', baseUrl: model.base, timeoutMs: 1000 });
  const d = await route('ledi dirençsiz bağlarsam ne olur', catalog, { llm });
  assert.equal(d.clip_id, 'E02');
  assert.equal(model.requests.length, 0);
});

test('uygulama sunucusu → model uç noktası → sözleşme yanıtı', async () => {
  const model = await startFakeModel((req, body, res) =>
    chatReply(res, '{"clip_id":"U02","reason":"çarpılma etkisi"}'),
  );
  closers.push(model.close);
  const app = await startApp(createLlm({ apiKey: 'k', model: 'm', baseUrl: model.base, timeoutMs: 1000 }));
  closers.push(app.close);

  const { status, body } = await postRoute(app.base, { query: VAGUE });
  assert.equal(status, 200);
  assert.equal(body.clip_id, 'U02');
  assert.equal(body.next_clip_id, 'G01');
  assert.equal(body.layer, 'llm');
  assert.equal(model.requests[0].body.messages.at(-1).content.includes(VAGUE), true);
});

test('model katalog dışı kimlik uydurursa HTTP üzerinden de fallback', async () => {
  const model = await startFakeModel((req, body, res) => chatReply(res, '{"clip_id":"Z99","reason":"uydurma"}'));
  closers.push(model.close);
  const app = await startApp(createLlm({ apiKey: 'k', model: 'm', baseUrl: model.base, timeoutMs: 1000 }));
  closers.push(app.close);
  const { body } = await postRoute(app.base, { query: VAGUE });
  assert.equal(body.clip_id, catalog.fallback_clip_id);
  assert.equal(body.fallback, true);
  assert.ok(!body.reason.includes('uydurma'));
});
