// Canlıda görülen: gemini-3.1-flash-lite "503 high demand" veriyordu → her belirsiz soru 112'ye düşüyordu.
// Davranış: model meşgulse (429/500/503/404) zincirdeki sıradaki modele geçilir; maliyet kullanılan modelin fiyatıyla hesaplanır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGeminiSelector, PRICING } from '../src/llm_gemini.js';

const catalog = JSON.parse(readFileSync(new URL('./fixtures/mini_catalog.json', import.meta.url)));
const ok = (obj) => ({ ok: true, status: 200, json: async () => ({
  candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }],
  usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 10 } }), text: async () => '' });
const busy = { ok: false, status: 503, json: async () => ({}), text: async () => 'high demand' };

test('ilk model 503 → ikinci modele geçer', async () => {
  const calls = [];
  const f = async (url) => { calls.push(url); return url.includes('model-a') ? busy : ok({ clip_id: 'YANIK', confidence: 0.7, reason: 'x' }); };
  const out = await createGeminiSelector({ apiKey: 'k', model: 'model-a,gemini-2.5-flash-lite', fetchImpl: f })('soru', catalog);
  assert.equal(out.clip_id, 'YANIK');
  assert.equal(calls.length, 2);
  assert.equal(out.model, 'gemini-2.5-flash-lite');
  const p = PRICING['gemini-2.5-flash-lite'];
  assert.ok(Math.abs(out.cost_usd - (100 * p.in + 10 * p.out) / 1e6) < 1e-12);
});

test('tüm modeller meşgulse hata fırlatır (motor fallback’e çevirir)', async () => {
  const f = async () => busy;
  await assert.rejects(() => createGeminiSelector({ apiKey: 'k', model: 'a,b', fetchImpl: f })('soru', catalog));
});

test('400 (bizim hatamız) zincirde devam etmez', async () => {
  let n = 0;
  const f = async () => { n++; return { ok: false, status: 400, json: async () => ({}), text: async () => 'bad' }; };
  await assert.rejects(() => createGeminiSelector({ apiKey: 'k', model: 'a,b', fetchImpl: f })('soru', catalog));
  assert.equal(n, 1);
});

test('varsayılan zincir birden fazla model içerir', async () => {
  const calls = [];
  const f = async (url) => { calls.push(url); return busy; };
  await assert.rejects(() => createGeminiSelector({ apiKey: 'k', fetchImpl: f })('soru', catalog));
  assert.ok(calls.length >= 2);
});
