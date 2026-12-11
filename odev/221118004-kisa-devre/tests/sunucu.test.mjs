import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAppServer } from '../src/server.mjs';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const ids = new Set(catalog.clips.map((c) => c.clip_id));
const CONTRACT = ['clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'next_clip_id', 'reason'];
const VAGUE = 'evdeki elektrikli düzenek tuhaf davranıyor, sebebi ne olabilir';

// The model tries to smuggle generated content next to a valid clip_id.
const chatty = async () =>
  JSON.stringify({
    clip_id: 'E02',
    reason: 'led',
    answer: 'LED dirençsiz bağlanırsa aşırı akımdan yanar.',
    transcript: 'uydurma metin',
    source_url: 'https://example.com/uydurma',
    start_s: 0,
  });

let server;
let base;
before(async () => {
  server = createAppServer({ catalog, llm: chatty });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const ask = async (query) => {
  const res = await fetch(`${base}/api/route`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  return { status: res.status, body: await res.json() };
};

test('üretim yasağı: yanıtta yalnız sözleşme alanları var, oynatılan her şey katalogdan', async () => {
  for (const q of [VAGUE, '', 'pilin artısını eksisine bağlarsam ne olur']) {
    const { status, body } = await ask(q);
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body).sort(), CONTRACT, q);
    assert.ok(ids.has(body.clip_id), `katalog dışı clip_id: ${body.clip_id}`);
    assert.ok(body.next_clip_id === null || ids.has(body.next_clip_id));
    assert.ok(!JSON.stringify(body).includes('uydurma'), 'modelin ürettiği içerik yanıta sızdı');
    assert.ok(!JSON.stringify(body).includes('LED dirençsiz bağlanırsa'), 'modelin cevabı yanıta sızdı');
  }
});

test('katalog dosyası sunucudan değiştirilmeden okunur', async () => {
  const res = await fetch(`${base}/catalog.json`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), catalog);
});
