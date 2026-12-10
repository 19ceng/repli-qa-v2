// Regresyon: altın set N04 — "bebeğimin boğazına" yetişkin Heimlich'e gidiyordu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keywordMatch } from '../src/keyword.js';
import { loadCatalog } from '../src/load_catalog.js';
import { fileURLToPath } from 'node:url';

const { catalog } = loadCatalog(fileURLToPath(new URL('../', import.meta.url)));

for (const q of ['8 aylık bebeğimin boğazına boncuk kaçtı', 'bebeğin boğazına üzüm kaçtı', 'bebek boğuluyor']) {
  test(`N04 regresyon: "${q}" → HEIMLICH_BEBEK`, () => {
    assert.equal(keywordMatch(q, catalog).best?.clip_id, 'HEIMLICH_BEBEK');
  });
}
test('yetişkin tıkanması yetişkinde kalır', () => {
  assert.equal(keywordMatch('babamın boğazına et kaçtı', catalog).best?.clip_id, 'HEIMLICH_YETISKIN');
});
