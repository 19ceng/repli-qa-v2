// TDD adım 2 (kırmızı): Aşama 1 anahtar kelime katmanı — açık eşleşmeler LLM'e gitmeden çözülür.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/router.js';

function spyLlm() {
  const llm = async () => { llm.calls += 1; return { clip_id: 'AKOR_NEDIR', tokens: 50 }; };
  llm.calls = 0;
  return llm;
}

async function expectKeyword(query, clipId) {
  const llm = spyLlm();
  const out = await decide(query, { llm });
  assert.equal(out.clip_id, clipId, `"${query}" → ${out.clip_id} (${out.reason})`);
  assert.equal(llm.calls, 0, `"${query}" LLM'e gitmemeliydi`);
  return out;
}

test('akor sembolü ve Türkçe adı aynı klibe çözülür', async () => {
  const cases = {
    'Am akoru nasıl basılır': 'AKOR_AM',
    'la minör': 'AKOR_AM',
    'LA MINOR AKORU': 'AKOR_AM',
    'A akoru': 'AKOR_A',
    'la majör nasıl basılır?': 'AKOR_A',
    'fa minör nasıl basılıyor': 'AKOR_FM',
    'F akorunu göster': 'AKOR_F',
    'bm': 'AKOR_BM',
    'sol minor akoru': 'AKOR_GM',
    'Do majör': 'AKOR_C',
    're akoru': 'AKOR_D',
  };
  for (const [q, id] of Object.entries(cases)) {
    const out = await expectKeyword(q, id);
    assert.equal(out.layer, 'keyword');
    assert.equal(out.tokens, 0);
  }
});

test('kavram anahtar kelimeleri doğru klibe gider', async () => {
  const cases = {
    'gitarımı nasıl akort ederim': 'AKORT_YAPMA',
    'bare nasıl basılır': 'BARE_MANTIGI',
    'akor ile akort arasındaki fark ne': 'AKOR_AKORT_FARKI',
    'akor nedir': 'AKOR_NEDIR',
    'diyagramdaki x işareti ne demek': 'DIYAGRAM_CARPI',
    'akor şeması nasıl okunur': 'DIYAGRAM_OKUMA',
    'akor geçişlerim çok yavaş': 'AKOR_GECIS',
  };
  for (const [q, id] of Object.entries(cases)) await expectKeyword(q, id);
});

test("kavram, akor adından önce gelir: 'F zor' → kolay F", async () => {
  await expectKeyword('F akoru çok zor basamıyorum', 'KOLAY_F');
  await expectKeyword('barresiz f nasıl basılır', 'KOLAY_F');
});

test('katalogda olmayan akor LLM\'e gitmeden fallback alır (ders uydurulmaz)', async () => {
  for (const q of ['C7 akoru nasıl basılır', 'Gsus4', 'si bemol majör', 'F# minör akoru']) {
    const out = await expectKeyword(q, 'FALLBACK_ISTEK');
    assert.equal(out.fallback, true);
  }
});

test('açık eşleşme yoksa karar LLM seçiciye devredilir', async () => {
  const llm = spyLlm();
  const out = await decide('parmaklarım çok acıyor ne yapayım', { llm });
  assert.equal(llm.calls, 1);
  assert.equal(out.layer, 'llm');
});
