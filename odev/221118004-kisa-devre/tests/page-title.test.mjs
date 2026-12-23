// The page title is what link previews (LinkedIn, chat apps) show, so it carries the name only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('sayfa başlığı yalnız uygulamanın adı: WattHappens', () => {
  const titles = [...html.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1]);
  assert.deepEqual(titles, ['WattHappens']);
});
