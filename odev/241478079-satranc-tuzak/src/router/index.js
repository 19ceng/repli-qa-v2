import { performance } from "node:perf_hooks";

import { getClipById, getClipCategoryMap } from "../clips/index.js";
import { createFallbackDecision } from "../fallback/index.js";
import { preprocessQuery } from "../preprocessing/index.js";
import { validateRouterOutput } from "../validator/index.js";

function finalizeDecision(candidate, t0, usage = null) {
  const latency_ms = Number((performance.now() - t0).toFixed(2));
  const withLatency = { ...candidate, latency_ms };
  const validation = validateRouterOutput(withLatency);

  const decision = validation.valid
    ? withLatency
    : createFallbackDecision("invalid_clip_id", validation.errors.join(" "), latency_ms);

  return {
    decision,
    meta: {
      latency_ms: decision.latency_ms,
      layer: decision.layer,
      usage: usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, cost_usd: 0 },
      clip: getClipById(decision.clip_id),
    },
  };
}

/**
 * JEV System One karar yönlendiricisi (Aşama 1 deterministik + Aşama 2 LLM + Aşama 3 fallback).
 * @param {string} query
 * @param {object} [options]
 * @returns {Promise<{ decision: object, meta: object }>}
 */
export async function routeQuery(query, options = {}) {
  const t0 = performance.now();

  if (!options.forceLlm) {
    const pre = preprocessQuery(query);

    if (pre.status === "blocked") {
      return finalizeDecision(createFallbackDecision(pre.fallbackCode), t0);
    }

    if (pre.status === "matched" && pre.bestMatch) {
      const clip = getClipById(pre.bestMatch.clip_id);
      const terms = pre.bestMatch.matchedTerms.slice(0, 3).join(", ");
      return finalizeDecision(
        {
          clip_id: clip.clip_id,
          category: clip.category,
          confidence: pre.bestMatch.confidence,
          reason: `Deterministik eşleşme (${clip.category_label}): ${terms}.`,
          fallback: false,
          layer: "keyword",
        },
        t0
      );
    }
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (options.forceLlm && typeof fetchImpl === "function") {
    try {
      const res = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      if (!res.ok) {
        return finalizeDecision(createFallbackDecision("api_error", `HTTP ${res.status}`), t0);
      }
      const data = await res.json();
      const raw = data?.choices?.[0]?.message?.content;
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      const catMap = getClipCategoryMap();
      return finalizeDecision(
        {
          clip_id: parsed?.clip_id,
          category: parsed?.category ?? catMap.get(parsed?.clip_id),
          confidence: Number(parsed?.confidence ?? 0),
          reason: String(parsed?.reason || "LLM seçimi"),
          fallback: Boolean(parsed?.fallback),
          layer: "llm",
        },
        t0
      );
    } catch (err) {
      return finalizeDecision(createFallbackDecision("api_error", err?.message || "err"), t0);
    }
  }

  return finalizeDecision(createFallbackDecision("no_match"), t0);
}
