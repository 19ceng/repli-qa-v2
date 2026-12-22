import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, responseSchema, createOpenRouterSelector, NONE } from '../src/llm.js';
import { catalog } from './helpers.js';

test('LLM istemi yalnızca soruyu ve clip_id+title+tags menüsünü içerir (transkript, URL, anahtar yok)', () => {
  const msgs = buildMessages('soru metni', catalog);
  const payload = JSON.parse(msgs[1].content);
  assert.deepEqual(Object.keys(payload).sort(), ['menu', 'user_query']);
  assert.equal(payload.user_query, 'soru metni');
  for (const item of payload.menu) assert.deepEqual(Object.keys(item).sort(), ['clip_id', 'tags', 'title']);
  assert.ok(!payload.menu.some((m) => m.clip_id === catalog.fallback_clip_id));
  const all = JSON.stringify(msgs);
  assert.ok(!all.includes('youtube.com') && !all.includes('transcript'));
});

test('yapılandırılmış çıktı: clip_id enum = katalog id\'leri + NONE', () => {
  const s = responseSchema(catalog).json_schema.schema;
  const ids = catalog.clips.filter((c) => c.clip_id !== catalog.fallback_clip_id).map((c) => c.clip_id);
  assert.deepEqual(s.properties.clip_id.enum, [...ids, NONE]);
  assert.equal(s.additionalProperties, false);
});

test('anahtar yoksa seçici oluşturulmaz (LLM çağrısı yapılmaz)', () => {
  assert.equal(createOpenRouterSelector({ apiKey: '' }), null);
});

test('OpenRouter istemcisi: şema ile istek atar, cevabı ayrıştırır (mock fetch)', async () => {
  let sent;
  const fetchImpl = async (url, opts) => {
    sent = { url, body: JSON.parse(opts.body), auth: opts.headers.Authorization };
    return { ok: true, json: async () => ({ choices: [{ message: { content: '{"clip_id":"PILAV_01","confidence":0.8}' } }], usage: { prompt_tokens: 800, completion_tokens: 10 } }) };
  };
  const sel = createOpenRouterSelector({ apiKey: 'test-key', model: 'qwen/qwen3.8-flash', fetchImpl });
  const r = await sel('pilavım lapa oluyor', catalog);
  assert.equal(r.clip_id, 'PILAV_01');
  assert.equal(sent.body.response_format.type, 'json_schema');
  assert.equal(sent.body.temperature, 0);
  assert.equal(sent.auth, 'Bearer test-key');
});

test('OpenRouter HTTP hatası istisna fırlatır (router bunu fallback\'e çevirir)', async () => {
  const sel = createOpenRouterSelector({ apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 429 }) });
  await assert.rejects(() => sel('x', catalog), /429/);
});
