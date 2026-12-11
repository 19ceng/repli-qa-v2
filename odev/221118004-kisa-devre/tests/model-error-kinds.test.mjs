// On the live site the reason stayed "model hatası" with no status: the failure was not an HTTP answer
// or a timeout. The reason must also tell a bad model URL, a connection error and an unreadable reply apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '../src/router.mjs';
import { createLlm } from '../src/llm.mjs';
import { catalog, VAGUE } from './helpers/http.mjs';

const withFetch = (fetch, baseUrl = 'https://llm.example/v1') => createLlm({ apiKey: 'k', model: 'm', baseUrl, fetch });

test('geçersiz model adresi: "model adresi geçersiz"', async () => {
  const llm = createLlm({ apiKey: 'k', model: 'm', baseUrl: 'generativelanguage.googleapis.com/v1beta/openai' });
  const d = await route(VAGUE, catalog, { llm });
  assert.equal(d.clip_id, catalog.fallback_clip_id);
  assert.equal(d.reason, 'model adresi geçersiz');
});

test('bağlantı hatası kodunu söyler', async () => {
  const fetch = async () => {
    throw new TypeError('fetch failed', { cause: Object.assign(new Error('getaddrinfo'), { code: 'ENOTFOUND' }) });
  };
  const d = await route(VAGUE, catalog, { llm: withFetch(fetch) });
  assert.equal(d.reason, 'model bağlantı hatası (ENOTFOUND)');
});

test('200 ama boş ya da JSON olmayan yanıt ayrı söylenir', async () => {
  const empty = async () => new Response(JSON.stringify({ choices: [{ message: { content: '' } }] }), { status: 200 });
  assert.equal((await route(VAGUE, catalog, { llm: withFetch(empty) })).reason, 'model boş yanıt verdi');
  const html = async () => new Response('<html>hata</html>', { status: 200, headers: { 'content-type': 'text/html' } });
  assert.equal((await route(VAGUE, catalog, { llm: withFetch(html) })).reason, 'model yanıtı okunamadı');
});
