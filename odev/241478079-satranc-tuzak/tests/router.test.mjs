import test from "node:test";
import assert from "node:assert/strict";

import { getClipById } from "../src/clips/index.js";
import { buildSelectorPrompt } from "../src/llm/index.js";
import { routeQuery } from "../src/router/index.js";
import { ALLOWED_KEYS } from "../src/validator/index.js";

test("no-generation contract: decision contains only contract keys and clip comes strictly from catalog.json", async () => {
  const { decision, meta } = await routeQuery("Çoban matı nasıl yapılır?");

  const keys = Object.keys(decision).sort();
  assert.deepEqual(keys, [...ALLOWED_KEYS].sort());
  assert.equal("answer" in decision, false);
  assert.equal("generated_text" in decision, false);

  const catalogClip = getClipById(decision.clip_id);
  assert.deepEqual(meta.clip, catalogClip);
  const duration = meta.clip.end_s - meta.clip.start_s;
  assert.ok(duration >= 10 && duration <= 60, `Expected 10..60s clip, got ${duration}s`);
  assert.match(meta.clip.embed_url, /^https:\/\/www\.youtube\.com\/embed\/.+\?start=\d+&end=\d+$/);
});

test("buildSelectorPrompt only exposes clip_id, title, and tags from catalog.json", () => {
  const prompt = buildSelectorPrompt();
  assert.ok(prompt.includes("COBAN_MATI_01"));
  assert.ok(prompt.includes("EN_PASSANT_01"));
  assert.equal(prompt.includes("https://www.youtube.com"), false);
});

test("Stage 2 Gemini Flash structured enum response routes ambiguous query to layer=llm", async () => {
  let capturedBody = null;
  const mockFetch = async (url, init) => {
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    clip_id: "VEZIR_GAMBITI_01",
                    confidence: 0.87,
                    reason: "d4 sonrası c4 piyon sürüşü Vezir Gambiti ile eşleşti.",
                    fallback: false,
                  }),
                },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 310, candidatesTokenCount: 38, totalTokenCount: 348 },
      }),
    };
  };

  const { decision, meta } = await routeQuery("satrançta beyazla d4 oynadıktan sonra c4 piyonu vermek", {
    provider: "gemini",
    apiKey: "fake-gemini-key",
    forceLlm: true,
    fetchImpl: mockFetch,
  });

  assert.ok(capturedBody.generationConfig.responseSchema.properties.clip_id.enum.includes("VEZIR_GAMBITI_01"));
  assert.equal(decision.clip_id, "VEZIR_GAMBITI_01");
  assert.equal(decision.layer, "llm");
  assert.equal(decision.fallback, false);
  assert.equal(meta.usage.total_tokens, 348);
});

test("Stage 2 falls back safely on LLM HTTP error or timeout", async () => {
  const errorFetch = async () => ({ ok: false, status: 502, json: async () => ({}) });
  const errRes = await routeQuery("belirsiz satranç sorusu", {
    provider: "openrouter",
    apiKey: "fake-key",
    forceLlm: true,
    fetchImpl: errorFetch,
  });
  assert.equal(errRes.decision.clip_id, "SATRANC_FALLBACK_01");
  assert.equal(errRes.decision.layer, "fallback");

  const abortFetch = async () => {
    const e = new Error("Aborted");
    e.name = "AbortError";
    throw e;
  };
  const timeoutRes = await routeQuery("belirsiz satranç sorusu", {
    provider: "gemini",
    apiKey: "fake-key",
    forceLlm: true,
    fetchImpl: abortFetch,
  });
  assert.equal(timeoutRes.decision.clip_id, "SATRANC_FALLBACK_01");
  assert.equal(timeoutRes.decision.layer, "fallback");
});
