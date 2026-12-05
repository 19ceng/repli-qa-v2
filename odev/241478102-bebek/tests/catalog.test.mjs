import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('hazır kliplerin aralıkları ve yerel ses dosyaları katalogla uyumlu', () => {
  const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url)));
  assert.equal(new Set(catalog.map(record => record.clip_id)).size, catalog.length);
  assert.equal(catalog.filter(record => record.clip_id === 'FALLBACK').length, 1);
  for (const record of catalog) {
    assert.match(record.clip_id, /^(?:S\d{3}|FALLBACK)$/);
    assert.ok(record.source_url && record.title && record.transcript);
    assert.ok(Array.isArray(record.tags));
    assert.ok(record.start_s >= 0 && record.end_s - record.start_s >= 10 && record.end_s - record.start_s <= 60);
    assert.equal(record.audio_url, './media/' + record.clip_id + '.wav');
    const wave = readFileSync(new URL('../' + record.audio_url, import.meta.url));
    assert.equal(wave.subarray(0, 4).toString(), 'RIFF');
    assert.equal(wave.subarray(8, 12).toString(), 'WAVE');
    const sampleRateBytes = wave.readUInt32LE(28);
    let offset = 12;
    while (offset + 8 <= wave.length && wave.subarray(offset, offset + 4).toString() !== 'data') {
      const length = wave.readUInt32LE(offset + 4);
      offset += 8 + length + (length % 2);
    }
    assert.ok(offset + 8 <= wave.length);
    const duration = wave.readUInt32LE(offset + 4) / sampleRateBytes;
    assert.ok(record.end_s <= duration + 0.001, record.clip_id);
  }
  if (process.env.SUBMISSION_CHECK === '1') assert.ok(catalog.length >= 21, 'En az 20 cevap kaydı ve bir fallback gerekli');
});
