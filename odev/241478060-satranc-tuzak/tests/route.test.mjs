// api/route.js: Vercel sunucu ucu. Ağ yok; sahte selectClip / sahte fetch enjekte edilir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createHandler } = require("../api/route.js");
const catalog = require("./fixtures/mini_catalog.json");

// Vercel ve düz node:http ile aynı şekilde çalışan küçük req/res taklidi.
async function call(handler, { method = "POST", body, ip = "1.2.3.4" } = {}) {
  const req = { method, body, headers: { "x-forwarded-for": ip }, socket: { remoteAddress: ip } };
  const res = {
    statusCode: 200, headers: {}, text: "",
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(s) { this.text = s || ""; }
  };
  await handler(req, res);
  return { status: res.statusCode, headers: res.headers, json: res.text ? JSON.parse(res.text) : null, text: res.text };
}

function fakeLLM(answer) {
  const fn = async () => { fn.calls++; return answer; };
  fn.calls = 0;
  return fn;
}

test("POST {q} anahtar kelimeyle eşleşirse LLM'e gitmeden sözleşmeyi döndürür", async () => {
  const llm = fakeLLM({ clip_id: "COBAN_MATI_01" });
  const r = await call(createHandler({ catalog, selectClip: llm }), { body: { q: "koridor matı" } });
  assert.equal(r.status, 200);
  assert.equal(r.json.clip_id, "KORIDOR_MATI_01");
  assert.equal(r.json.layer, "keyword");
  assert.equal(llm.calls, 0);
  assert.match(r.headers["content-type"], /application\/json/);
});

test("yalnızca POST kabul edilir; gövde string JSON olarak da gelebilir", async () => {
  const h = createHandler({ catalog });
  assert.equal((await call(h, { method: "GET" })).status, 405);
  const r = await call(h, { body: JSON.stringify({ q: "koridor matı" }) });
  assert.equal(r.json.clip_id, "KORIDOR_MATI_01");
});

test("bozuk gövde ve boş soru çökertmez, fallback döner", async () => {
  const h = createHandler({ catalog, selectClip: fakeLLM({ clip_id: "COBAN_MATI_01" }) });
  for (const body of ["{bozuk", undefined, { q: 42 }, { q: "" }]) {
    const r = await call(h, { body });
    assert.equal(r.status, 200);
    assert.equal(r.json.clip_id, "FALLBACK_01");
    assert.equal(r.json.layer, "fallback");
  }
});

test("LLM katalog dışı id döndürürse istemciye yine katalogdaki fallback gider", async () => {
  const r = await call(createHandler({ catalog, selectClip: fakeLLM({ clip_id: "UYDURMA_1" }) }), { body: { q: "rakibim garip oynadı" } });
  assert.equal(r.json.clip_id, "FALLBACK_01");
  assert.ok(catalog.clips.some((c) => c.clip_id === r.json.clip_id));
});

test("günlük LLM kotası dolunca LLM çağrılmaz, güvenli fallback döner", async () => {
  const llm = fakeLLM({ clip_id: "KORIDOR_MATI_01", reason: "x" });
  const h = createHandler({ catalog, selectClip: llm, llmDailyCap: 1 });
  const a = await call(h, { body: { q: "rakibim garip oynadı" } });
  const b = await call(h, { body: { q: "yine garip bir şey oldu" } });
  assert.equal(llm.calls, 1);
  assert.equal(a.json.layer, "llm");
  assert.equal(b.json.layer, "fallback");
  assert.match(b.json.reason, /kota/i);
});

test("aynı IP'den dakikada çok istek gelirse 429 döner", async () => {
  const h = createHandler({ catalog, perMinute: 2 });
  await call(h, { body: { q: "koridor" } });
  await call(h, { body: { q: "koridor" } });
  assert.equal((await call(h, { body: { q: "koridor" } })).status, 429);
  assert.equal((await call(h, { body: { q: "koridor" }, ip: "5.6.7.8" })).status, 200, "başka IP etkilenmez");
});

test("API anahtarı hiçbir cevapta görünmez", async () => {
  const KEY = "sk-or-v1-TESTANAHTARI0000";
  const fetchImpl = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '{"clip_id":"KORIDOR_MATI_01","reason":"r"}' } }], usage: { prompt_tokens: 10, completion_tokens: 3, cost: 0 } }) });
  const h = createHandler({ catalog, env: { OPENROUTER_API_KEY: KEY }, fetchImpl });
  const r = await call(h, { body: { q: "kalem son sıraya girdi" } });
  assert.equal(r.json.layer, "llm");
  assert.ok(!r.text.includes(KEY));
});
