// TDD adım 3 (kırmızı): Aşama 2 Gemini seçici. Gerçek ağ yok; fetch taklit edilir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { geminiSelector } from '../src/llm.js';
import { decide } from '../src/router.js';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const IDS = catalog.clips.map((c) => c.clip_id);
const VAGUE = 'parmaklarım çok acıyor ne yapayım';

function fakeFetch(reply, capture = {}) {
  return async (url, init) => {
    capture.url = url;
    capture.init = init;
    capture.body = JSON.parse(init.body);
    return new Response(JSON.stringify(reply), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}
const geminiReply = (clipId, inTok = 410, outTok = 9) => ({
  candidates: [{ content: { parts: [{ text: JSON.stringify({ clip_id: clipId }) }] } }],
  usageMetadata: { promptTokenCount: inTok, candidatesTokenCount: outTok, totalTokenCount: inTok + outTok },
});

test('istem yalnızca soruyu ve clip_id + title + tags menüsünü içerir; çıktı enum ile kilitli', async () => {
  const cap = {};
  const select = geminiSelector({ apiKey: 'test-key', model: 'm', fetchImpl: fakeFetch(geminiReply('AKOR_GECIS'), cap) });
  await select(VAGUE);

  const sent = JSON.stringify(cap.body);
  assert.ok(sent.includes(VAGUE), 'soru isteme eklenmeli');
  for (const c of catalog.clips) {
    assert.ok(sent.includes(c.clip_id), `menüde ${c.clip_id} yok`);
    assert.ok(!sent.includes(c.video_id), 'video kimliği LLM\'e gönderilmemeli');
    if (c.transcript.length > 40) assert.ok(!sent.includes(c.transcript.slice(0, 40)), 'transkript LLM\'e gönderilmemeli');
  }
  const schema = cap.body.generationConfig.responseSchema;
  assert.deepEqual([...schema.properties.clip_id.enum].sort(), [...IDS].sort());
  assert.equal(cap.body.generationConfig.responseMimeType, 'application/json');
  assert.equal(cap.init.headers['x-goog-api-key'], 'test-key', 'anahtar başlıkta, URL\'de değil');
  assert.ok(!String(cap.url).includes('test-key'));
});

test('seçim ve token sayıları yanıttan okunur', async () => {
  const select = geminiSelector({ apiKey: 'k', model: 'm', fetchImpl: fakeFetch(geminiReply('AKOR_GECIS', 400, 8)) });
  const pick = await select(VAGUE);
  assert.deepEqual(pick, { clip_id: 'AKOR_GECIS', tokens_in: 400, tokens_out: 8 });

  const out = await decide(VAGUE, { llm: select });
  assert.equal(out.layer, 'llm');
  assert.equal(out.tokens, 408);
  assert.ok(out.cost_usd > 0 && out.cost_usd < 0.01, `maliyet ${out.cost_usd}`);
});

test('zaman aşımında sistem çökmez, süre sınırı içinde fallback verir', async () => {
  const slowFetch = (url, init) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(new Response('{}')), 5000);
    init.signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('aborted')); });
  });
  const select = geminiSelector({ apiKey: 'k', model: 'm', timeoutMs: 200, fetchImpl: slowFetch });
  const t0 = performance.now();
  const out = await decide(VAGUE, { llm: select });
  assert.ok(performance.now() - t0 < 1500, 'zaman aşımı uygulanmadı');
  assert.equal(out.clip_id, catalog.fallback_clip);
  assert.equal(out.layer, 'fallback');
});

test('HTTP hatası ve bozuk yanıt fallback\'e düşer', async () => {
  const err500 = async () => new Response('{"error":{"message":"quota"}}', { status: 429 });
  const broken = fakeFetch({ candidates: [{ content: { parts: [{ text: 'tamam, Am akoru şöyle basılır...' }] } }] });
  for (const fetchImpl of [err500, broken]) {
    const out = await decide(VAGUE, { llm: geminiSelector({ apiKey: 'k', model: 'm', fetchImpl }) });
    assert.equal(out.clip_id, catalog.fallback_clip);
  }
});

test('anahtar yoksa seçici oluşturulmaz', () => {
  assert.throws(() => geminiSelector({ apiKey: '' }), /anahtar/i);
});
