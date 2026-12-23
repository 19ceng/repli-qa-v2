// Deployed site: only public/ is published, the same security headers apply, and the
// functions answer with the shared handlers. No real key may reach a test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SECURITY_HEADERS } from '../../src/server.mjs';
import { catalog } from '../helpers/http.mjs';

for (const k of Object.keys(process.env)) if (/^(OPENROUTER_|LLM_|GEMINI_)/.test(k)) delete process.env[k];

const root = new URL('../../', import.meta.url);
const cfg = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8'));

test('vercel.json: yalnız public/ yayımlanır, katalog fonksiyona yönlenir', () => {
  assert.equal(cfg.outputDirectory, 'public');
  assert.equal(existsSync(new URL('public/index.html', root)), true);
  assert.equal(existsSync(new URL('public/.env', root)), false);
  assert.deepEqual(cfg.rewrites, [{ source: '/catalog.json', destination: '/api/catalog' }]);
});

test('vercel.json: her yanıtta yerel sunucuyla aynı güvenlik başlıkları', () => {
  const all = cfg.headers.find((h) => h.source === '/(.*)');
  assert.ok(all, 'tüm yollar için başlık kuralı yok');
  const set = Object.fromEntries(all.headers.map(({ key, value }) => [key, value]));
  assert.deepEqual(set, SECURITY_HEADERS);
});

test('api/route.mjs: POST kural kararı verir, GET 405; modelsiz ortamda yedek klip', async () => {
  const { POST, GET } = await import('../../api/route.mjs');
  const res = await POST(new Request('https://x.example/api/route', { method: 'POST', body: JSON.stringify({ query: 'Sigorta neden atar?' }) }));
  assert.equal((await res.json()).clip_id, 'E09');
  assert.equal((await GET(new Request('https://x.example/api/route'))).status, 405);
  const vague = await POST(new Request('https://x.example/api/route', { method: 'POST', body: JSON.stringify({ query: 'evdeki elektrikli düzenek tuhaf davranıyor' }) }));
  assert.equal((await vague.json()).clip_id, catalog.fallback_clip_id);
});

test('api/catalog.mjs: katalog JSON döner', async () => {
  const { GET } = await import('../../api/catalog.mjs');
  assert.deepEqual(await (await GET(new Request('https://x.example/catalog.json'))).json(), catalog);
});
