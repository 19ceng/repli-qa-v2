// Static file serving: only files under public/ are reachable, with security headers.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { startApp } from '../helpers/http.mjs';

let app;
before(async () => {
  app = await startApp(undefined, { withUi: true });
});
after(() => app.close());

// fetch() normalizes "../", so raw paths go through node:http to reach the server unchanged.
const raw = (path, method = 'GET') =>
  new Promise((resolve, reject) => {
    const { hostname, port } = new URL(app.base);
    const req = request({ hostname, port, path, method }, (res) => {
      let body = '';
      res.on('data', (d) => (body += d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });

test('yol kaçışı ve gizli dosyalar sunulmaz', async () => {
  for (const path of ['/.env', '/../.env', '/%2e%2e/.env', '/..%2f.env', '/fonts/../../.env', '/../src/server.mjs',
    '/src/server.mjs', '/package.json', '/tests/golden_eval.json', '/..%5c..%5c.env', '//etc/passwd']) {
    const r = await raw(path);
    assert.equal(r.status, 404, path);
    assert.ok(!/OPENROUTER|import |"scripts"/.test(r.body), path);
  }
});

test('arayüz dosyaları doğru türle ve güvenlik başlıklarıyla sunulur', async () => {
  const cases = [['/', /^text\/html/], ['/app.mjs', /^text\/javascript/], ['/player.mjs', /^text\/javascript/],
    ['/style.css', /^text\/css/], ['/favicon.svg', /^image\/svg\+xml/], ['/fonts/inter-latin-400-normal.woff2', /^font\/woff2/]];
  for (const [path, type] of cases) {
    const r = await raw(path);
    assert.equal(r.status, 200, path);
    assert.match(r.headers['content-type'], type, path);
    assert.equal(r.headers['x-content-type-options'], 'nosniff', path);
    const csp = r.headers['content-security-policy'];
    assert.match(csp, /script-src 'self'(;|$)/, path);
    assert.match(csp, /frame-ancestors 'none'/, path);
    assert.match(csp, /frame-src https:\/\/www\.youtube-nocookie\.com/, path);
    assert.ok(!/unsafe-inline|unsafe-eval/.test(csp), path);
  }
});

test('statik dosyalar yalnız GET/HEAD kabul eder', async () => {
  assert.equal((await raw('/', 'POST')).status, 405);
  assert.equal((await raw('/style.css', 'DELETE')).status, 405);
  assert.equal((await raw('/', 'HEAD')).status, 200);
});

test('API yanıtı da güvenlik başlıklarını taşır', async () => {
  const r = await raw('/api/route', 'GET');
  assert.equal(r.status, 405);
  assert.ok(r.headers['content-security-policy']);
});
