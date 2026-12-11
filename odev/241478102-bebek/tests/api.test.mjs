import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import handler from '../api/decide.mjs';

function send(method, body) {
  return new Promise((resolve, reject) => {
    Promise.resolve(handler({ method, body }, {
      status(code) { this.code = code; return this; },
      json(payload) { resolve({ code: this.code, payload }); },
    })).catch(reject);
  });
}

test('karar ucu hazır katalog sorusunu kimliğiyle döndürür', async () => {
  const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url)));
  const clip = catalog.find(entry => entry.clip_id !== 'FALLBACK');
  assert.ok(clip);
  const { code, payload } = await send('POST', { question: clip.title });
  assert.equal(code, 200);
  assert.equal(payload.clip_id, clip.clip_id);
  assert.equal(payload.layer, 'keyword');
  assert.equal('transcript' in payload, false);
});

test('karar ucu boş soruyu fallback olarak ve GET isteğini 405 ile karşılar', async () => {
  const { code, payload } = await send('POST', { question: '' });
  assert.equal(code, 200);
  assert.equal(payload.clip_id, 'FALLBACK');
  assert.equal((await send('GET')).code, 405);
});
