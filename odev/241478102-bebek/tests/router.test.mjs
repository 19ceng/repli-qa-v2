import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide } from '../src/router.mjs';

const catalog = [{ clip_id: 'S001', title: 'Gebelik öncesi görüşme', tags: ['gebelik', 'görüşme'] }, { clip_id: 'FALLBACK', title: 'Yedek', tags: [] }];

test('katalog dışı kimlik yedek klibi seçer', async () => {
  const result = await decide('gebelik görüşmesi hakkında bilgi', catalog, async () => ({ choice: 'UNKNOWN', confidence: 1 }));
  assert.equal(result.clip_id, 'FALLBACK');
  assert.equal(result.layer, 'fallback');
});

test('boş girdi Jev çağrısı yapmaz', async () => {
  let called = false;
  const result = await decide(' ', catalog, async () => { called = true; });
  assert.equal(result.clip_id, 'FALLBACK');
  assert.equal(called, false);
});

test('karar sadece katalog kimliği ve karar bilgisi içerir', async () => {
  const result = await decide('Gebelik öncesi görüşme', catalog);
  assert.equal(result.clip_id, 'S001');
  assert.deepEqual(Object.keys(result).sort(), ['clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'reason']);
});
