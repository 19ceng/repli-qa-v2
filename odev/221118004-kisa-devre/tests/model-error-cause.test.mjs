// The live site still showed a bare "model hatası": a connection error whose cause has a message but no
// code (e.g. a mistyped scheme gives "unknown scheme"). The reason must carry that short cause text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/router.mjs';
import { createLlm } from '../src/llm.mjs';
import { catalog, VAGUE } from './helpers/http.mjs';

test('kodsuz bağlantı nedeni gerekçede kısa metin olarak görünür', async () => {
  const llm = createLlm({ apiKey: 'k', model: 'm', baseUrl: 'htps://llm.example/v1' });
  const d = await route(VAGUE, catalog, { llm });
  assert.equal(d.clip_id, catalog.fallback_clip_id);
  assert.equal(d.reason, 'model bağlantı hatası (unknown scheme)');
});

test('neden metni kısaltılır ve anahtar içermez', async () => {
  const fetch = async () => {
    throw new TypeError('fetch failed', { cause: new Error(`bad k-secret-9 ${'x'.repeat(200)}`) });
  };
  const llm = createLlm({ apiKey: 'k-secret-9', model: 'm', baseUrl: 'https://llm.example/v1', fetch });
  const d = await route(VAGUE, catalog, { llm });
  assert.match(d.reason, /^model bağlantı hatası \(/);
  assert.doesNotMatch(d.reason, /k-secret-9/);
  assert.ok(d.reason.length <= 80, d.reason);
});
