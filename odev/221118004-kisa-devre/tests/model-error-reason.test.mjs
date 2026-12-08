// When the model fails, the user sees the fallback clip. "Neden bu klip?" must say which failure it was
// (HTTP status or timeout), so a fallback on the live site can be explained. The provider's message and
// the key stay on the server; only the status code reaches the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/router.mjs';
import { catalog, VAGUE } from './helpers/http.mjs';

const throwing = (err) => async () => {
  throw err;
};

test('HTTP hatasında gerekçe durum kodunu söyler, sağlayıcı mesajını taşımaz', async () => {
  for (const status of [400, 403, 404, 429, 503]) {
    const d = await route(VAGUE, catalog, { llm: throwing(new Error(`model HTTP ${status}: INVALID_ARGUMENT API key not valid`)) });
    assert.equal(d.clip_id, catalog.fallback_clip_id);
    assert.equal(d.reason, `model hatası (HTTP ${status})`);
  }
});

test('zaman aşımında gerekçe "model zaman aşımı"', async () => {
  const timeout = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  const d = await route(VAGUE, catalog, { llm: throwing(timeout) });
  assert.equal(d.clip_id, catalog.fallback_clip_id);
  assert.equal(d.reason, 'model zaman aşımı');
});

test('ağ hatası gibi diğer hatalar genel gerekçeyle kalır', async () => {
  const d = await route(VAGUE, catalog, { llm: throwing(new TypeError('fetch failed')) });
  assert.equal(d.reason, 'model hatası');
});
