// Canlı yayında görülen hata: Vercel'de catalog.json çalışma dizininde değilse fonksiyon 500 veriyordu.
// Davranış: katalog her dizinden bulunur; handler ASLA exception fırlatmaz, en kötü durumda fallback döner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { loadCatalog } from '../src/load_catalog.js';
import { handleDecide, resetEngine } from '../src/handler.js';

test('loadCatalog çalışma dizininden bağımsız (Vercel /var/task)', () => {
  const { catalog, source } = loadCatalog(tmpdir());
  assert.ok(catalog.length >= 21, `katalog bulunamadı: ${source}`);
});

test('handler başka bir cwd ile de karar verir', async () => {
  const cwd = process.cwd();
  process.chdir(tmpdir());
  try {
    resetEngine();
    const r = await handleDecide({ q: 'Burnum durmadan kanıyor' }, {});
    assert.equal(r.clip_id, 'BURUN_KANAMASI');
  } finally { process.chdir(cwd); resetEngine(); }
});

test('handler motor kurulamazsa bile çökmez, fallback döner', async () => {
  resetEngine();
  const r = await handleDecide({ q: 'yanık' }, {}, { root: '/olmayan/dizin', forceRoot: true });
  assert.equal(r.clip_id, 'FALLBACK_112');
  assert.equal(r.fallback, true);
  resetEngine();
});
