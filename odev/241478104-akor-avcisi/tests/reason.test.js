// TDD adım 6 (kırmızı): "Neden bu klip?" satırı kullanıcıya regex değil, eşleşen kelimeyi göstermeli.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/router.js';

test('anahtar kelime gerekçesi okunur: eşleşen ifadeyi içerir, regex sözdizimi içermez', async () => {
  const cases = [['parmaklarım tellere değince ses boğuk çıkıyor', 'boguk'], ['bare nasıl basılır', 'bare'], ['gitarımı nasıl akort ederim', 'akort']];
  for (const [q, word] of cases) {
    const out = await decide(q, {});
    assert.equal(out.layer, 'keyword');
    assert.ok(out.reason.includes(word), `gerekçe '${word}' içermeli: ${out.reason}`);
    assert.ok(!/\\b|[|()]/.test(out.reason), `gerekçede regex sözdizimi var: ${out.reason}`);
  }
});
