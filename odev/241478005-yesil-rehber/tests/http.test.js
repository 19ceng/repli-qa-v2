import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDecisionHandler } from '../api/decision.js';
import catalog from '../src/catalog.js';
import { createRouter } from '../src/router.js';
import credits from '../public/credits.json' with { type: 'json' };

test('API yalnızca POST kabul eder, bozuk ve aşırı büyük istekler modele gitmez', async () => {
  let calls = 0;
  const handle = createDecisionHandler(createRouter(catalog, async () => { calls++; }));
  const url = 'http://localhost/api/decision';
  assert.equal((await handle(new Request(url))).status, 405);
  for (const body of ['{', JSON.stringify({ question: 'a'.repeat(5000) })]) {
    const response = await handle(new Request(url, { method: 'POST', body }));
    assert.equal((await response.json()).reason, 'invalid_input');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
  assert.equal(calls, 0);
});

test('aktif uzaktaki klipler kaynak atfı taşır ve izin bekleyen GardenSMART adresi içermez', () => {
  const remote = catalog.filter((clip) => clip.clip_id !== 'fallback');
  assert.ok(remote.length >= 20);
  assert.deepEqual(Object.keys(credits).sort(), remote.map((clip) => clip.clip_id).sort());
  for (const clip of remote) {
    assert.doesNotMatch(clip.source_url, /gardensmart\.tv/i);
    assert.ok(credits[clip.clip_id].author);
    assert.match(credits[clip.clip_id].licenseUrl, /^https:\/\//);
  }
});
