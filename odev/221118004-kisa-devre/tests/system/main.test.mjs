// System test: starts the real entry point (node src/main.mjs) as a separate process.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { catalog, VAGUE, postRoute } from '../helpers/http.mjs';

const projectDir = fileURLToPath(new URL('../../', import.meta.url));
let child;
let base;

before(async () => {
  // ENV_FILE=none and an empty key: the system test never touches a real model or a real .env.
  child = spawn(process.execPath, ['src/main.mjs'], {
    cwd: projectDir,
    env: { PATH: process.env.PATH, PORT: '0', HOST: '127.0.0.1', ENV_FILE: 'none', OPENROUTER_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  base = await new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error(`sunucu başlamadı: ${out}`)), 5000);
    child.stdout.on('data', (d) => {
      out += d;
      const m = out.match(/listening (http:\/\/\S+) model=off/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    child.stderr.on('data', (d) => (out += d));
    child.on('exit', (code) => reject(new Error(`sunucu çıktı (${code}): ${out}`)));
  });
});

after(async () => {
  if (child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill('SIGTERM');
  await exited;
});

test('gerçek giriş: anahtar kelime, tehlike akışı, model yokken fallback', async () => {
  const kw = await postRoute(base, { query: 'Kondansatörü ters bağlarsam ne olur?' });
  assert.equal(kw.status, 200);
  assert.equal(kw.body.clip_id, 'E03');
  assert.equal(kw.body.layer, 'keyword');

  const danger = await postRoute(base, { query: 'prize çatal sokarsam ne olur' });
  assert.equal(danger.body.clip_id, 'U01');
  assert.equal(danger.body.next_clip_id, 'G01');

  const vague = await postRoute(base, { query: VAGUE });
  assert.equal(vague.body.clip_id, catalog.fallback_clip_id);
  assert.equal(vague.body.layer, 'fallback');
});

test('gerçek giriş: katalog sunulur ve oynatılacak her klip 10–60 sn', async () => {
  const served = await (await fetch(`${base}/catalog.json`)).json();
  assert.deepEqual(served, catalog);
  for (const c of served.clips) assert.ok(c.end_s - c.start_s >= 10 && c.end_s - c.start_s <= 60, c.clip_id);
});

test('gerçek giriş: SIGTERM ile temiz kapanır', async () => {
  const exited = new Promise((resolve) => child.once('exit', (code) => resolve(code)));
  child.kill('SIGTERM');
  assert.equal(await exited, 0);
});
