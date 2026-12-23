import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPicker, buildBody } from '../src/gemini.js'

const candidates = [{ clip_id: 'A_KLIP', title: 'Başlık', tags: ['bir', 'iki'] }]
const reply = (text, status = 200) => async () =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 9, thoughtsTokenCount: 3 } }), { status })

test('istek yalnızca aday kimlikleri ve "YOK" seçeneğine izin verir', () => {
  const b = buildBody('soru', candidates)
  assert.deepEqual(b.generationConfig.responseSchema.properties.id.enum, ['A_KLIP', 'YOK'])
  assert.ok(b.contents[0].parts[0].text.includes('A_KLIP|Başlık|bir, iki'))
})

test('cevap kimlik, güven ve token sayısına çevrilir; düşünme tokenı da sayılır', async () => {
  const pick = createPicker({ apiKey: 'test', fetchImpl: reply('{"id":"A_KLIP","p":80}') })
  assert.deepEqual(await pick({ question: 's', candidates }), { clip_id: 'A_KLIP', confidence: 0.8, tokens: { in: 120, out: 12 } })
})

test('anahtar yoksa seçici kurulmaz, HTTP hatası fırlatılır', async () => {
  assert.equal(createPicker({ apiKey: '' }), undefined)
  await assert.rejects(createPicker({ apiKey: 'test', fetchImpl: reply('', 429) })({ question: 's', candidates }), /429/)
})
