// TDD: Aşama 2 LLM seçicisi (src/select_llm.js). Ağ yok: fetch sahte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { makeSelector } = require("../src/select_llm.js");
const catalog = require("./fixtures/mini_catalog.json");
const menu = catalog.clips.map((c) => ({ clip_id: c.clip_id, title: c.title, tags: c.tags }));

function fakeFetch(reply, status = 200) {
  const f = async (url, init) => { f.url = url; f.body = JSON.parse(init.body); f.headers = init.headers;
    return { ok: status === 200, status, json: async () => reply }; };
  return f;
}
const okReply = (content, usage = { prompt_tokens: 300, completion_tokens: 20, cost: 0 }) =>
  ({ choices: [{ message: { content } }], usage });

test("istem yalnızca soruyu ve clip_id + title + tags listesini içerir (transkript, link yok)", async () => {
  const f = fakeFetch(okReply('{"clip_id":"KORIDOR_MATI_01","reason":"arka sıra"}'));
  await makeSelector({ key: "test", model: "m", fetchImpl: f })("kalem son sıraya girdi", menu);
  const text = JSON.stringify(f.body.messages);
  assert.ok(text.includes("kalem son sıraya girdi"));
  for (const c of catalog.clips) { assert.ok(text.includes(c.clip_id)); assert.ok(text.includes(c.title)); }
  for (const yasak of ["transcript", "source_url", "youtube.com", "start_s"]) assert.ok(!text.includes(yasak), yasak);
});

test("çıktı JSON şemasıyla kısıtlanır: clip_id katalog ID'lerinden oluşan bir enum", async () => {
  const f = fakeFetch(okReply('{"clip_id":"COBAN_MATI_01","reason":"x"}'));
  await makeSelector({ key: "test", model: "m", fetchImpl: f })("soru", menu);
  const rf = f.body.response_format;
  assert.equal(rf.type, "json_schema");
  const props = rf.json_schema.schema.properties;
  assert.deepEqual(props.clip_id.enum, catalog.clips.map((c) => c.clip_id));
  assert.equal(rf.json_schema.strict, true);
  assert.equal(f.body.temperature, 0);
  assert.equal(f.headers.Authorization, "Bearer test");
});

test("model cevabı clip_id, kısa reason ve sayısal usage olarak döner", async () => {
  const f = fakeFetch(okReply('{"clip_id":"FRIED_LIVER_01","reason":"f7 fedası"}', { prompt_tokens: 410, completion_tokens: 18, cost: 0.00002 }));
  const r = await makeSelector({ key: "test", model: "m", fetchImpl: f })("soru", menu);
  assert.equal(r.clip_id, "FRIED_LIVER_01");
  assert.equal(r.reason, "f7 fedası");
  assert.deepEqual(r.usage, { prompt_tokens: 410, completion_tokens: 18, cost_usd: 0.00002 });
});

test("HTTP hatası ve bozuk JSON hata fırlatır (karar motoru bunu fallback'e çevirir)", async () => {
  await assert.rejects(makeSelector({ key: "t", model: "m", fetchImpl: fakeFetch({}, 429) })("s", menu), /429/);
  await assert.rejects(makeSelector({ key: "t", model: "m", fetchImpl: fakeFetch(okReply("bu json değil")) })("s", menu));
});

test("anahtar yoksa seçici oluşturulmaz (null): LLM katmanı kapalı", () => {
  assert.equal(makeSelector({ key: "", model: "m" }), null);
});

test("gecikme ayarı: düşünme kapalı, menüde klip başına en fazla 4 etiket", async () => {
  const f = fakeFetch(okReply('{"clip_id":"COBAN_MATI_01","reason":"x"}'));
  const long = [{ clip_id: "X_01", title: "X", tags: ["a1", "a2", "a3", "a4", "a5", "a6"] }];
  await makeSelector({ key: "test", model: "m", fetchImpl: f })("soru", long);
  assert.deepEqual(f.body.reasoning, { enabled: false });
  const text = JSON.stringify(f.body.messages);
  assert.ok(text.includes("a4") && !text.includes("a5"));
});
