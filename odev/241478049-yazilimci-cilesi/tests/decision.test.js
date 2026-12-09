import test from "node:test";
import assert from "node:assert/strict";
import { decideClip, loadCatalog } from "../src/decisionEngine.js";

const catalog = loadCatalog();
const validIds = new Set(catalog.clips.map((c) => c.clip_id));

test("1. Katalog dışı clip_id döndüğünde fallback devreye girer", async () => {
  const res = await decideClip("belirsiz bir kariyer sorusu", {
    catalog,
    apiKey: "fake-key",
    llmCaller: async () => ({ clip_id: "OLMAYAN_KLIP_999", reason: "test" })
  });
  assert.equal(res.clip_id, "FALLBACK_01");
  assert.equal(res.fallback, true);
  assert.equal(res.layer, "fallback");
});

test("2. Boş girdi LLM'e gitmeden fallback'e düşer", async () => {
  let llmCalled = false;
  const res = await decideClip("   ", {
    catalog,
    apiKey: "fake-key",
    llmCaller: async () => {
      llmCalled = true;
      return { clip_id: "TUTORIAL_CEHENNEMI", reason: "test" };
    }
  });
  assert.equal(llmCalled, false);
  assert.equal(res.clip_id, "FALLBACK_01");
  assert.equal(res.fallback, true);
});

test("3. Üretim yasağı: yalnızca catalog.json içindeki bir kayıt döner", async () => {
  const res = await decideClip("Easy Apply ile iş bulamıyorum", { catalog, llmCaller: null });
  assert.equal(validIds.has(res.clip_id), true);
  assert.equal("generated_text" in res, false);
  assert.equal("audio_url" in res, false);
});
