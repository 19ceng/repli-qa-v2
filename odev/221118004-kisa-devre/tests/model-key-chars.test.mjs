// A key pasted with a line break or a non-ASCII character makes fetch throw before any request,
// and Node's message quotes the whole Authorization header, key included. That message must never
// reach the log or the browser, and the reason must name the problem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLlm } from '../src/llm.mjs';
import { route } from '../src/router.mjs';
import { createRouteHandler } from '../src/vercel.mjs';
import { catalog, VAGUE } from './helpers/http.mjs';

const SECRET = 'AIzaSECRET123';

test('anahtarda satır sonu ya da ASCII dışı karakter: istek gitmez, gerekçe sorunu söyler', async () => {
  for (const key of [`${SECRET}\nX`, `${SECRET}ş`, `${SECRET}​`]) {
    let calls = 0;
    const fetch = async () => {
      calls += 1;
      throw new Error('should not be called');
    };
    const llm = createLlm({ apiKey: key, model: 'm', baseUrl: 'https://llm.example/v1', fetch });
    await assert.rejects(llm({ query: VAGUE, catalog }), (err) => {
      assert.doesNotMatch(err.message, new RegExp(SECRET));
      return true;
    });
    assert.equal(calls, 0, JSON.stringify(key));
    const d = await route(VAGUE, catalog, { llm });
    assert.equal(d.reason, 'model anahtarı geçersiz karakter içeriyor', JSON.stringify(key));
  }
});

test('istemciden çıkan hata mesajında anahtar maskelenir; log anahtarı içermez', async () => {
  const fetch = async () => {
    throw new TypeError(`Headers.append: "Bearer ${SECRET}" is an invalid header value.`);
  };
  const llm = createLlm({ apiKey: SECRET, model: 'm', baseUrl: 'https://llm.example/v1', fetch });
  await assert.rejects(llm({ query: VAGUE, catalog }), (err) => {
    assert.doesNotMatch(err.message, new RegExp(SECRET));
    return true;
  });
  const logs = [];
  const handler = createRouteHandler({ catalog, llm, log: (line) => logs.push(line) });
  await handler(new Request('https://x.example/api/route', { method: 'POST', body: JSON.stringify({ query: VAGUE }) }));
  assert.equal(logs.length, 1);
  assert.doesNotMatch(logs[0], new RegExp(SECRET));
});
