// Gemini seçici: istem yalnızca soru + clip_id/title/tags içerir; çıktı enum şemasıyla kısıtlanır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGeminiSelector, PRICING } from '../src/llm_gemini.js';

const catalog = JSON.parse(readFileSync(new URL('./fixtures/mini_catalog.json', import.meta.url)));

function fakeFetch(payload, status = 200) {
  const f = async (url, init) => { f.url = url; f.body = JSON.parse(init.body); return { ok: status === 200, status, json: async () => payload, text: async () => JSON.stringify(payload) }; };
  return f;
}
const okPayload = (obj) => ({
  candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }],
  usageMetadata: { promptTokenCount: 400, candidatesTokenCount: 20 },
});

test('istem yalnızca soru + id/title/tags taşır; transcript/URL sızmaz', async () => {
  const f = fakeFetch(okPayload({ clip_id: 'YANIK', confidence: 0.8, reason: 'yanık' }));
  const sel = createGeminiSelector({ apiKey: 'test', model: 'gemini-3.1-flash-lite', fetchImpl: f });
  await sel('mutfakta elim yandı', catalog);
  const prompt = JSON.stringify(f.body.contents);
  assert.ok(prompt.includes('mutfakta elim yandı'));
  assert.ok(prompt.includes('YANIK') && prompt.includes('Yanıkta ilk yardım'));
  assert.ok(!prompt.includes('youtube.com'), 'source_url isteme girmemeli');
  assert.ok(!prompt.includes('20 dakika suya'), 'transcript isteme girmemeli');
});

test('responseSchema: clip_id katalog id’leri + NONE enum, JSON çıktı, temperature 0', async () => {
  const f = fakeFetch(okPayload({ clip_id: 'YANIK', confidence: 0.8, reason: 'x' }));
  await createGeminiSelector({ apiKey: 'k', fetchImpl: f })('soru', catalog);
  const gc = f.body.generationConfig;
  assert.equal(gc.responseMimeType, 'application/json');
  assert.equal(gc.temperature, 0);
  assert.deepEqual(gc.responseSchema.properties.clip_id.enum.sort(), ['BURUN_KANAMASI', 'KANAMA_DIS', 'NONE', 'YANIK'].sort());
  assert.ok(!gc.responseSchema.properties.clip_id.enum.includes('FALLBACK_112'));
});

test('token kullanımı ve maliyet hesaplanır', async () => {
  const f = fakeFetch(okPayload({ clip_id: 'YANIK', confidence: 0.8, reason: 'x' }));
  const out = await createGeminiSelector({ apiKey: 'k', model: 'gemini-3.1-flash-lite', fetchImpl: f })('soru', catalog);
  assert.equal(out.tokens_in, 400);
  assert.equal(out.tokens_out, 20);
  const p = PRICING['gemini-3.1-flash-lite'];
  assert.ok(Math.abs(out.cost_usd - (400 * p.in + 20 * p.out) / 1e6) < 1e-12);
});

test('HTTP hatası exception fırlatır (motor fallback’e çevirir)', async () => {
  const f = fakeFetch({ error: 'quota' }, 429);
  await assert.rejects(() => createGeminiSelector({ apiKey: 'k', fetchImpl: f })('soru', catalog));
});

test('bozuk JSON exception fırlatır', async () => {
  const f = fakeFetch({ candidates: [{ content: { parts: [{ text: 'merhaba ben bir tarif' }] } }] });
  await assert.rejects(() => createGeminiSelector({ apiKey: 'k', fetchImpl: f })('soru', catalog));
});
