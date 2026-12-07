import { test } from "node:test";
import assert from "node:assert/strict";
import { validateClip } from "../src/router/validate.js";
import { testCatalog } from "./fixtures.mjs";

test("katalog disi clip_id donerse guvenli fallback devreye girer", () => {
  const llmRaw = { clip_id: "UYDURMA_KLIP_999", confidence: 0.9, reason: "LLM halusinasyonu" };
  const result = validateClip(llmRaw, testCatalog, { layer: "llm" });
  assert.equal(result.clip_id, "FALLBACK_GENEL");
  assert.equal(result.fallback, true);
  assert.equal(result.layer, "fallback");
});

test("katalogda var olan clip_id onaylanir, layer etiketi korunur", () => {
  const llmRaw = { clip_id: "BANKA_ARAMA_01", confidence: 0.85, reason: "LLM secimi" };
  const result = validateClip(llmRaw, testCatalog, { layer: "llm" });
  assert.equal(result.clip_id, "BANKA_ARAMA_01");
  assert.equal(result.fallback, false);
  assert.equal(result.layer, "llm");
});

test("LLM hic clip_id dondurmezse (null/undefined) fallback devreye girer", () => {
  const result = validateClip(null, testCatalog, { layer: "llm" });
  assert.equal(result.fallback, true);
  assert.equal(result.clip_id, "FALLBACK_GENEL");
});
