// Karar motoru davranış testleri (TDD). Ağ çağrısı yok: LLM sahte fonksiyonlarla enjekte edilir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRouter } from "../src/router.js";

const catalog = JSON.parse(readFileSync(new URL("./fixtures/mini_catalog.json", import.meta.url), "utf8"));

// TDD-1 (kırmızı): katalog dışı clip_id dönerse fallback devreye girer
test("katalog dışı clip_id → FALLBACK_112", { todo: "TDD kırmızı: henüz uygulanmadı" }, async () => {
  const router = createRouter({ catalog, llm: async () => ({ clip_id: "UYDURMA_KLIP_99", confidence: 0.99, reason: "uydurdum" }) });
  const out = await router.route("arkadaşım tuhaf davranıyor");
  assert.equal(out.clip_id, "FALLBACK_112");
  assert.equal(out.fallback, true);
  assert.equal(out.layer, "fallback");
});
