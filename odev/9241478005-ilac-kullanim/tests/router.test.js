import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { routeQuery } from "../src/router.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "..", "catalog.json"), "utf8")
);

test("TDD-2: LLM katalog dışı bir clip_id döndürdüğünde FALLBACK_01 devreye girmeli", async () => {
  const fakeLlmSelector = async () => ({
    clip_id: "NON_EXISTENT_CLIP_999",
    confidence: 0.99,
    reason: "Uydurma klip kimliği denemesi",
  });

  const res = await routeQuery("belirsiz bir medikal kullanım sorusu", CATALOG, {
    mode: "llm-only",
    llmSelector: fakeLlmSelector,
  });

  assert.equal(res.clip_id, "FALLBACK_01");
  assert.equal(res.fallback, true);
  assert.equal(res.layer, "fallback");
});
