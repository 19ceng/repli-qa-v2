// Local server must find the static files on every OS (Windows path.normalize gives "\\style.css").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveStatic } from '../src/static.js';

test('static files resolve to the same public names on every OS', () => {
  assert.equal(resolveStatic('/'), 'index.html');
  assert.equal(resolveStatic('/style.css'), 'style.css');
  assert.equal(resolveStatic('/app.js'), 'app.js');
  assert.equal(resolveStatic('/catalog.json'), 'catalog.json');
});

test('anything outside the public list is refused', () => {
  for (const p of ['/.env', '/../.env', '/src/config.js', '/%2e%2e/.env', '/tests/golden_eval.json']) {
    assert.equal(resolveStatic(p), null, p);
  }
});
