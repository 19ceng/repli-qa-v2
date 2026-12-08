import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLlm } from '../src/llm.mjs';
import { route } from '../src/router.mjs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const ids = catalog.clips.map((c) => c.clip_id);
const VAGUE = 'evdeki elektrikli düzenek tuhaf davranıyor, sebebi ne olabilir';

// Records the outgoing request and answers like an OpenAI-compatible endpoint.
function recordingFetch(content) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return new Response(
      JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 20 } }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };
  fn.calls = calls;
  return fn;
}

const make = (fetch, extra = {}) =>
  createLlm({ apiKey: 'test-key', model: 'test/model', baseUrl: 'https://llm.example/v1', timeoutMs: 1000, fetch, ...extra });

test('istem yalnız soruyu ve clip_id + title + tags listesini taşır', async () => {
  const fetch = recordingFetch('{"clip_id":"E24","reason":"ac dc"}');
  await make(fetch)({ query: VAGUE, catalog });
  assert.equal(fetch.calls.length, 1);
  const { url, init, body } = fetch.calls[0];
  assert.equal(url, 'https://llm.example/v1/chat/completions');
  assert.equal(init.headers.authorization, 'Bearer test-key');
  assert.equal(body.model, 'test/model');

  const prompt = body.messages.map((m) => m.content).join('\n');
  assert.ok(prompt.includes(VAGUE), 'soru istemde yok');
  for (const c of catalog.clips) {
    assert.ok(prompt.includes(c.clip_id), `${c.clip_id} istemde yok`);
    assert.ok(prompt.includes(c.title), `${c.clip_id} başlığı istemde yok`);
    for (const t of c.tags) assert.ok(prompt.includes(t), `${c.clip_id} etiketi istemde yok: ${t}`);
    assert.ok(!prompt.includes(c.source_url), `${c.clip_id} source_url istemde`);
    assert.ok(!prompt.includes(c.video_id), `${c.clip_id} video_id istemde`);
    if (c.transcript.length > 40) assert.ok(!prompt.includes(c.transcript.slice(0, 40)), `${c.clip_id} transcript istemde`);
  }
});

test('yanıt şeması clip_id alanını katalog kimlikleriyle sınırlar', async () => {
  const fetch = recordingFetch('{"clip_id":"E24","reason":"ac dc"}');
  const reply = await make(fetch)({ query: VAGUE, catalog });
  assert.equal(reply, '{"clip_id":"E24","reason":"ac dc"}');
  const { body } = fetch.calls[0];
  assert.equal(body.temperature, 0);
  assert.equal(body.response_format.type, 'json_schema');
  const schema = body.response_format.json_schema.schema;
  assert.deepEqual(schema.properties.clip_id.enum, ids);
  assert.deepEqual(schema.required.sort(), ['clip_id', 'reason']);
  assert.equal(schema.additionalProperties, false);
});

test('zaman aşımında model beklenmez, karar fallback olur', async () => {
  const hanging = (url, init) =>
    new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)));
  const started = performance.now();
  const d = await route(VAGUE, catalog, { llm: make(hanging, { timeoutMs: 50 }) });
  assert.ok(performance.now() - started < 1000, 'zaman aşımı uygulanmadı');
  assert.equal(d.clip_id, catalog.fallback_clip_id);
  assert.equal(d.fallback, true);
  assert.equal(d.layer, 'fallback');
});

test('HTTP hatası veya boş yanıt fallback olur', async () => {
  const failing = async () => new Response('rate limited', { status: 429 });
  const empty = recordingFetch('');
  for (const fetch of [failing, empty]) {
    const d = await route(VAGUE, catalog, { llm: make(fetch) });
    assert.equal(d.clip_id, catalog.fallback_clip_id);
    assert.equal(d.layer, 'fallback');
  }
});
