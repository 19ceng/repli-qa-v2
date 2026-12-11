// LLM selectors are tested with a fake fetch: no network, no API key needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geminiSelector } from '../src/selectors/gemini.js';
import { openrouterSelector } from '../src/selectors/openrouter.js';
import { createEngine } from '../src/engine.js';
import { catalog } from './helpers.js';

const options = catalog.clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));
const ids = options.map((o) => o.clip_id);

function fakeFetch(body, status = 200) {
  const f = async (url, init) => {
    f.calls.push({ url, init, body: JSON.parse(init.body) });
    return { ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) };
  };
  f.calls = [];
  return f;
}

const geminiOk = (clip_id) => ({
  candidates: [{ content: { parts: [{ text: JSON.stringify({ clip_id, reason: 'qr kod sorusu' }) }] } }],
  usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 20, thoughtsTokenCount: 0 },
});

test('gemini: output is constrained to an enum of catalog clip_ids', async () => {
  const f = fakeFetch(geminiOk('QR_KOD_01'));
  const sel = geminiSelector({ apiKey: 'test-key', model: 'gemini-3.1-flash-lite', fetchImpl: f });
  const out = await sel({ query: 'qr okuttum', options });
  const { body, init } = f.calls[0];
  assert.deepEqual(body.generationConfig.responseSchema.properties.clip_id.enum, ids);
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(init.headers['x-goog-api-key'], 'test-key');
  assert.ok(!f.calls[0].url.includes('test-key'), 'key must not be in the URL');
  assert.equal(out.clip_id, 'QR_KOD_01');
  // cost: 1000 * 0.25/1e6 + 20 * 1.50/1e6
  assert.ok(Math.abs(out.usage.cost_usd - 0.00028) < 1e-9);
});

test('gemini: prompt holds only the question and clip_id/title/tags (no transcripts)', async () => {
  const f = fakeFetch(geminiOk('QR_KOD_01'));
  await geminiSelector({ apiKey: 'k', fetchImpl: f })({ query: 'soru', options });
  const sent = JSON.stringify(f.calls[0].body);
  const transcriptSnippet = catalog.clips[0].transcript.slice(0, 40);
  assert.ok(!sent.includes(transcriptSnippet));
  assert.ok(sent.includes('soru'));
});

test('gemini: HTTP error throws (engine turns it into fallback)', async () => {
  const sel = geminiSelector({ apiKey: 'k', fetchImpl: fakeFetch({ error: { message: 'quota' } }, 429) });
  await assert.rejects(sel({ query: 'x', options }));
  const r = await createEngine({ catalog, selector: sel }).decide('Bugün bana çok garip bir şey oldu');
  assert.equal(r.clip_id, 'FALLBACK_01');
});

test('openrouter: json_schema with enum, strict, usage parsed', async () => {
  const f = fakeFetch({
    choices: [{ message: { content: JSON.stringify({ clip_id: 'KAPORA_01', reason: 'kapora' }) } }],
    usage: { prompt_tokens: 900, completion_tokens: 15, cost: 0.00002 },
  });
  const out = await openrouterSelector({ apiKey: 'k', model: 'qwen/qwen3.8-flash', fetchImpl: f })({ query: 'kapora', options });
  const rf = f.calls[0].body.response_format;
  assert.equal(rf.type, 'json_schema');
  assert.equal(rf.json_schema.strict, true);
  assert.deepEqual(rf.json_schema.schema.properties.clip_id.enum, ids);
  assert.equal(out.clip_id, 'KAPORA_01');
  assert.equal(out.usage.input_tokens, 900);
  assert.equal(out.usage.cost_usd, 0.00002);
});
