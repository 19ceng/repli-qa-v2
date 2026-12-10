import test from "node:test";
import assert from "node:assert/strict";

import { validateRouterOutput } from "../src/validator/index.js";
import { routeQuery } from "../src/router/index.js";

test("validateRouterOutput rejects clip_id outside catalog.json", () => {
  const result = validateRouterOutput({
    clip_id: "FAKE_CLIP_999",
    category: "opening",
    confidence: 0.95,
    reason: "Uydurma klip denemesi",
    fallback: false,
    layer: "llm",
    latency_ms: 120,
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes("clip_id")));
});

test("routeQuery falls back to SATRANC_FALLBACK_01 when LLM returns out-of-catalog clip_id", async () => {
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              clip_id: "NON_EXISTENT_OPENING_99",
              category: "opening",
              confidence: 0.99,
              reason: "Katalog disi ID",
              fallback: false,
            }),
          },
        },
      ],
    }),
  });

  const { decision } = await routeQuery("garip belirsiz bir satranc durumu", {
    provider: "openrouter",
    apiKey: "test-key",
    forceLlm: true,
    fetchImpl: mockFetch,
  });

  assert.equal(decision.clip_id, "SATRANC_FALLBACK_01");
  assert.equal(decision.fallback, true);
  assert.equal(decision.layer, "fallback");
});
