// TDD — LLM seçicileri: yapılandırılmış çıktı (enum), istem içeriği, maliyet hesabı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGeminiSelector } from '../src/llm/gemini.js';
import { makeOpenRouterSelector } from '../src/llm/openrouter.js';

const list = [
  { clip_id: 'JULIENNE_01', title: 'Havuç julienne', tags: ['julienne'] },
  { clip_id: 'FALLBACK_01', title: 'Uygun klip yok', tags: ['fallback'] },
];

function fakeFetch(json, status = 200) {
  const calls = [];
  const fn = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return { ok: status < 300, status, json: async () => json, text: async () => JSON.stringify(json) }; };
  fn.calls = calls;
  return fn;
}

test('Gemini: clip_id ENUM şeması ile ister, anahtar URL\'de değil başlıkta gider', async () => {
  const f = fakeFetch({ candidates: [{ content: { parts: [{ text: '{"clip_id":"JULIENNE_01","confidence":0.8,"reason":"havuç"}' }] } }], usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 25 } });
  const sel = makeGeminiSelector({ apiKey: 'test-key', model: 'gemini-x', fetch: f, price: { input: 0.1, output: 0.4 } });
  const out = await sel('havuç ince kesim', list);
  const { url, init, body } = f.calls[0];
  assert.ok(!url.includes('test-key'));
  assert.equal(init.headers['x-goog-api-key'], 'test-key');
  const schema = body.generationConfig.responseSchema;
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(schema.properties.clip_id.enum, ['JULIENNE_01', 'FALLBACK_01']);
  assert.equal(out.clip_id, 'JULIENNE_01');
  assert.deepEqual([out.usage.input, out.usage.output], [200, 25]);
  assert.ok(Math.abs(out.usage.cost_usd - (200 * 0.1 + 25 * 0.4) / 1e6) < 1e-12);
});

test('OpenRouter: json_schema strict + enum, usage.cost varsa onu kullanır', async () => {
  const f = fakeFetch({ choices: [{ message: { content: '{"clip_id":"FALLBACK_01","confidence":0.6,"reason":"alan dışı"}' } }], usage: { prompt_tokens: 180, completion_tokens: 20, cost: 0.000012 } });
  const sel = makeOpenRouterSelector({ apiKey: 'or-key', model: 'qwen/x', fetch: f });
  const out = await sel('hava nasıl', list);
  const { init, body } = f.calls[0];
  assert.equal(init.headers.Authorization, 'Bearer or-key');
  assert.equal(body.response_format.type, 'json_schema');
  assert.equal(body.response_format.json_schema.strict, true);
  assert.deepEqual(body.response_format.json_schema.schema.properties.clip_id.enum, ['JULIENNE_01', 'FALLBACK_01']);
  assert.equal(out.clip_id, 'FALLBACK_01');
  assert.equal(out.usage.cost_usd, 0.000012);
});

test('İstem yalnızca soruyu ve clip_id/title/tags listesini içerir', async () => {
  const f = fakeFetch({ choices: [{ message: { content: '{"clip_id":"JULIENNE_01","confidence":1,"reason":"x"}' } }], usage: {} });
  await makeOpenRouterSelector({ apiKey: 'k', model: 'm', fetch: f })('kibrit çöpü havuç', list);
  const text = JSON.stringify(f.calls[0].body.messages);
  assert.ok(text.includes('kibrit çöpü havuç'));
  assert.ok(text.includes('JULIENNE_01') && text.includes('Havuç julienne'));
  assert.ok(!/transcript|start_s|source_url/.test(text));
});

test('Bozuk JSON veya HTTP hatası istisna fırlatır (router bunu fallback\'e çevirir)', async () => {
  const bad = fakeFetch({ choices: [{ message: { content: 'Tabii! Julienne için şunu yapın...' } }] });
  await assert.rejects(makeOpenRouterSelector({ apiKey: 'k', model: 'm', fetch: bad })('x y', list));
  const http = fakeFetch({ error: 'quota' }, 429);
  await assert.rejects(makeGeminiSelector({ apiKey: 'k', model: 'm', fetch: http })('x y', list), /429/);
});

test('Anahtar yoksa seçici oluşturulmaz (null)', () => {
  assert.equal(makeGeminiSelector({ apiKey: '' }), null);
  assert.equal(makeOpenRouterSelector({ apiKey: undefined }), null);
});
