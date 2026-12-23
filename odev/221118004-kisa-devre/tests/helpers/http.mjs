// Shared test helpers: real HTTP servers on random ports, no mocks of our own code.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createAppServer } from '../../src/server.mjs';

export const catalog = JSON.parse(readFileSync(new URL('../../catalog.json', import.meta.url), 'utf8'));
export const ids = new Set(catalog.clips.map((c) => c.clip_id));
export const VAGUE = 'evdeki elektrikli düzenek tuhaf davranıyor, sebebi ne olabilir';

async function listen(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const close = () =>
    new Promise((resolve) => {
      server.closeAllConnections?.();
      server.close(() => resolve());
    });
  return { server, base, close };
}

/** The app's own HTTP server with the given model function. */
export const publicDir = fileURLToPath(new URL('../../public/', import.meta.url));
export const startApp = (llm, { withUi = false } = {}) =>
  listen(createAppServer({ catalog, llm, publicDir: withUi ? publicDir : undefined }));

/**
 * A stand-in for an OpenAI-compatible endpoint. `handler(req, body, res)` decides the reply;
 * every request is recorded so tests can inspect what really went over the wire.
 */
export async function startFakeModel(handler) {
  const requests = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : null;
    requests.push({ method: req.method, url: req.url, headers: req.headers, body });
    await handler(req, body, res);
  });
  const s = await listen(server);
  return { ...s, requests };
}

export function chatReply(res, content, status = 200) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 20 } }));
}

export async function postRoute(base, payload, raw = false) {
  const res = await fetch(`${base}/api/route`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw ? payload : JSON.stringify(payload),
  });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {}
  return { status: res.status, headers: res.headers, text, body };
}

/** Observation file for the kati gate; only written when the gate runs this suite. */
export function writeEvidence(data) {
  const { KATI_EVIDENCE: file, KATI_RUN_ID: runId } = process.env;
  if (file && runId) writeFileSync(file, JSON.stringify({ run_id: runId, ...data }));
}
