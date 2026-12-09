// LLM sağlayıcıları (Gemini, OpenRouter). Gerçek ağa çıkılmaz: fetch sahte bir fonksiyonla değiştirilir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGemini, createOpenRouter, createLlmFromEnv } from '../src/llm.js';
import { buildLlmRequest } from '../src/prompt.js';
import { decide } from '../src/engine.js';

const RED = 'RED: llm.js henüz yok';
const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const ids = catalog.clips.map((c) => c.clip_id);
const request = buildLlmRequest('dün akşamki maçta hakemin verdiği kararı hiç anlamadım', catalog);

function fakeFetch(status, body) {
  const fn = async (url, init) => {
    fn.calls.push({ url, init, body: JSON.parse(init.body) });
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };
  fn.calls = [];
  return fn;
}

const geminiOk = {
  candidates: [{ content: { parts: [{ text: '{"clip_id":"TEKMELIK","confidence":0.8,"reason":"tekmelik sorusu"}' }] } }],
  usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 20, thoughtsTokenCount: 0, totalTokenCount: 1020 },
};

test('B8: Gemini isteği responseSchema enum + JSON çıktı ister ve seçimi + maliyeti döndürür', { todo: RED }, async () => {
  const fetchImpl = fakeFetch(200, geminiOk);
  const llm = createGemini({ apiKey: 'test-key', model: 'gemini-3.5-flash-lite', thinking: 'minimal', fetchImpl });
  const out = await llm(request);

  const { url, init, body } = fetchImpl.calls[0];
  assert.match(url, /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(init.headers['x-goog-api-key'], 'test-key');
  assert.ok(!url.includes('test-key'), 'anahtar URL\'de olmamalı');
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(body.generationConfig.responseSchema.properties.clip_id.enum, ids);
  assert.equal(body.generationConfig.temperature, 0);
  assert.equal(body.generationConfig.thinkingConfig.thinkingLevel, 'minimal');
  assert.ok(body.systemInstruction.parts[0].text.includes('SEÇİCİ'));

  assert.equal(out.clip_id, 'TEKMELIK');
  assert.equal(out.usage.provider, 'gemini');
  assert.equal(out.usage.input_tokens, 1000);
  assert.equal(out.usage.output_tokens, 20);
  assert.ok(Math.abs(out.usage.cost_usd - (1000 * 0.15 + 20 * 1.25) / 1e6) < 1e-12);
});

test('B8: Gemini HTTP hatası exception fırlatır (motor bunu fallback\'e çevirir)', { todo: RED }, async () => {
  const llm = createGemini({ apiKey: 'k', fetchImpl: fakeFetch(429, { error: { message: 'quota' } }) });
  await assert.rejects(() => llm(request), /429/);
  const r = await decide('dün akşamki maçta hakemin verdiği kararı hiç anlamadım', { catalog, llm });
  assert.equal(r.clip_id, catalog.fallback_clip_id);
  assert.equal(r.layer, 'fallback');
});

test('B8: OpenRouter isteği json_schema strict + require_parameters kullanır, maliyeti usage.cost\'tan okur', { todo: RED }, async () => {
  const fetchImpl = fakeFetch(200, {
    choices: [{ message: { content: '{"clip_id":"GERI_PAS_KURALI","confidence":0.7,"reason":"geri pas"}' } }],
    usage: { prompt_tokens: 1100, completion_tokens: 25, cost: 0.000052 },
  });
  const llm = createOpenRouter({ apiKey: 'or-key', model: 'qwen/qwen-2.5-7b-instruct', fetchImpl });
  const out = await llm(request);
  const { url, init, body } = fetchImpl.calls[0];
  assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(init.headers.Authorization, 'Bearer or-key');
  assert.equal(body.response_format.type, 'json_schema');
  assert.equal(body.response_format.json_schema.strict, true);
  assert.deepEqual(body.response_format.json_schema.schema.properties.clip_id.enum, ids);
  assert.equal(body.provider.require_parameters, true);
  assert.equal(out.clip_id, 'GERI_PAS_KURALI');
  assert.equal(out.usage.cost_usd, 0.000052);
  assert.equal(out.usage.input_tokens, 1100);
});

test('B8: token ve maliyet bilgisi motor cevabının usage alanına taşınır', { todo: RED }, async () => {
  const llm = createGemini({ apiKey: 'k', fetchImpl: fakeFetch(200, geminiOk) });
  const r = await decide('dün akşamki maçta hakemin verdiği kararı hiç anlamadım', { catalog, llm });
  assert.equal(r.layer, 'llm');
  assert.equal(r.usage.input_tokens, 1000);
  assert.ok(r.usage.cost_usd > 0);
});

test('B8: createLlmFromEnv anahtar yoksa null döner (motor güvenli fallback\'e düşer)', { todo: RED }, () => {
  assert.equal(createLlmFromEnv({}), null);
  assert.equal(createLlmFromEnv({ LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'your_gemini_api_key_here' }), null);
  assert.equal(typeof createLlmFromEnv({ LLM_PROVIDER: 'gemini', GEMINI_API_KEY: 'real' }), 'function');
  assert.equal(typeof createLlmFromEnv({ LLM_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'real' }), 'function');
});
