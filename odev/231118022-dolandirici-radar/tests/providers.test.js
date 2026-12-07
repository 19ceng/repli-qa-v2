import { test } from "node:test";
import assert from "node:assert/strict";
import { selectWithGemini } from "../src/router/providers/gemini.js";
import { selectWithOpenRouter } from "../src/router/providers/openrouter.js";
import { testCatalog } from "./fixtures.mjs";

const fakeOkResponse = (body) => ({ ok: true, status: 200, json: async () => body });
const fakeErrResponse = (status) => ({ ok: false, status, json: async () => ({}) });

test("selectWithGemini: basarili yanitta JSON parse edilir", async (t) => {
  t.before(() => {
    process.env.GEMINI_API_KEY = "test-key";
  });
  const fetchImpl = async () =>
    fakeOkResponse({
      candidates: [
        { content: { parts: [{ text: '{"clip_id":"KARGO_SMS_01","confidence":0.9,"reason":"test"}' }] } },
      ],
    });
  const result = await selectWithGemini("kargo sms geldi", testCatalog, { fetchImpl });
  assert.equal(result.clip_id, "KARGO_SMS_01");
});

test("selectWithGemini: API hatasi (HTTP 500) firlatir", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  const fetchImpl = async () => fakeErrResponse(500);
  await assert.rejects(() => selectWithGemini("soru", testCatalog, { fetchImpl }));
});

test("selectWithGemini: API key yoksa hemen hata firlatir (network'e gitmez)", async () => {
  delete process.env.GEMINI_API_KEY;
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return fakeOkResponse({});
  };
  await assert.rejects(() => selectWithGemini("soru", testCatalog, { fetchImpl }));
  assert.equal(called, false, "API key yokken fetch cagrilmamali");
});

test("selectWithOpenRouter: basarili yanitta JSON parse edilir (markdown/ekstra metin toleransli)", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  const fetchImpl = async () =>
    fakeOkResponse({
      choices: [{ message: { content: 'Elbette:\n{"clip_id":"BANKA_ARAMA_01","confidence":0.8,"reason":"test"}' } }],
    });
  const result = await selectWithOpenRouter("soru", testCatalog, { fetchImpl });
  assert.equal(result.clip_id, "BANKA_ARAMA_01");
});

test("selectWithOpenRouter: API hatasi firlatir", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  const fetchImpl = async () => fakeErrResponse(429);
  await assert.rejects(() => selectWithOpenRouter("soru", testCatalog, { fetchImpl }));
});
