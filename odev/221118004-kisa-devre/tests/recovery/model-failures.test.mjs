// Recovery: every way the model endpoint can fail ends in the fallback clip, and the next request recovers.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { createLlm } from '../../src/llm.mjs';
import { route } from '../../src/router.mjs';
import { catalog, VAGUE, startFakeModel, chatReply } from '../helpers/http.mjs';

const closers = [];
after(() => Promise.all(closers.map((c) => c())));

let mode = 'ok';
const model = await startFakeModel(async (req, body, res) => {
  if (mode === 'ok') return chatReply(res, '{"clip_id":"E24","reason":"ac dc"}');
  if (mode === '500') return chatReply(res, 'boom', 500);
  if (mode === 'html') {
    res.writeHead(200, { 'content-type': 'text/html' });
    return res.end('<html>bakımda</html>');
  }
  if (mode === 'drop') return req.socket.destroy();
  if (mode === 'slow') return setTimeout(() => chatReply(res, '{"clip_id":"E24","reason":"geç"}'), 400);
});
closers.push(model.close);
const llm = createLlm({ apiKey: 'k', model: 'm', baseUrl: model.base, timeoutMs: 150 });

for (const m of ['500', 'html', 'drop', 'slow']) {
  test(`model hatası (${m}) → fallback, sonra iyileşir`, async () => {
    mode = m;
    const started = performance.now();
    const bad = await route(VAGUE, catalog, { llm });
    assert.equal(bad.clip_id, catalog.fallback_clip_id);
    assert.equal(bad.layer, 'fallback');
    assert.ok(performance.now() - started < 1000);

    mode = 'ok';
    const good = await route(VAGUE, catalog, { llm });
    assert.equal(good.clip_id, 'E24');
    assert.equal(good.layer, 'llm');
  });
}

test('model adresine bağlanılamazsa fallback', async () => {
  // Reserve a port, then close it so the connection is refused.
  const port = await new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port: p } = s.address();
      s.close(() => resolve(p));
    });
  });
  const dead = createLlm({ apiKey: 'k', model: 'm', baseUrl: `http://127.0.0.1:${port}`, timeoutMs: 500 });
  const d = await route(VAGUE, catalog, { llm: dead });
  assert.equal(d.clip_id, catalog.fallback_clip_id);
  assert.equal(d.fallback, true);
});
