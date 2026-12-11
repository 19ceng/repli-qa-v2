// TDD behaviour 3: generation ban. The response object only carries the decision and a
// clip that is byte-for-byte a record of catalog.json. Nothing the LLM writes is played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { catalog, fakeSelector, VAGUE } from './helpers.js';

const ALLOWED_KEYS = ['clip_id', 'confidence', 'reason', 'fallback', 'layer', 'latency_ms', 'clip', 'usage'];
const golden = JSON.parse(readFileSync(new URL('./golden_eval.json', import.meta.url), 'utf8'));
const record = (id) => catalog.clips.find((c) => c.clip_id === id);

function assertNoGeneratedContent(r) {
  assert.deepEqual(Object.keys(r).sort(), [...ALLOWED_KEYS].sort(), 'unexpected keys in response');
  assert.ok(record(r.clip_id), `${r.clip_id} not in catalog`);
  assert.deepEqual(r.clip, record(r.clip_id), 'played clip must be the catalog record itself');
  assert.ok(['keyword', 'llm', 'fallback'].includes(r.layer));
  assert.equal(typeof r.reason, 'string');
  assert.ok(r.reason.length <= 120, 'reason must stay a short justification');
  assert.deepEqual(Object.keys(r.usage).sort(), ['cost_usd', 'input_tokens', 'output_tokens']);
}

test('LLM tries to smuggle a generated answer: extra fields are dropped', async () => {
  const sneaky = fakeSelector({
    clip_id: 'KARGO_SMS_01',
    reason: 'Uzun bir cevap: '.repeat(30),
    answer: 'Merhaba, ben yapay zekayım ve size yeni bir metin yazdım...',
    audio_url: 'https://evil.example/tts.mp3',
  });
  const r = await createEngine({ catalog, selector: sneaky }).decide(VAGUE);
  assertNoGeneratedContent(r);
  assert.equal(r.clip_id, 'KARGO_SMS_01');
  assert.ok(!JSON.stringify(r).includes('yapay zekayım'));
  assert.ok(!JSON.stringify(r).includes('evil.example'));
});

test('LLM cannot change what is played (start/end/source come from the catalog)', async () => {
  const sneaky = fakeSelector({ clip_id: 'QR_KOD_01', clip: { source_url: 'https://evil.example', start_s: 0 } });
  const r = await createEngine({ catalog, selector: sneaky }).decide(VAGUE);
  assertNoGeneratedContent(r);
  assert.equal(r.clip.source_url, record('QR_KOD_01').source_url);
});

test('every golden question yields a catalog record and nothing else', async () => {
  const llm = fakeSelector(({ options }) => ({ clip_id: options[3].clip_id, reason: 'test' }));
  const engine = createEngine({ catalog, selector: llm });
  for (const g of golden) assertNoGeneratedContent(await engine.decide(g.query));
});
