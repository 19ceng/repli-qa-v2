import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

import { getClipById } from "../clips/index.js";
import { createFallbackDecision } from "../fallback/index.js";
import { routeWithLlm } from "../llm/index.js";
import { preprocessQuery } from "../preprocessing/index.js";
import { validateRouterOutput } from "../validator/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

let envLoaded = false;

/**
 * Yerel .env dosyasını (varsa) process.env içine yükler.
 * Mevcut ortam değişkenlerinin üzerine yazmaz.
 */
export function loadEnvFile(envPath = path.join(PROJECT_ROOT, ".env")) {
  if (envLoaded) return;
  envLoaded = true;
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function finalizeDecision(candidate, t0, usage = null, model = null) {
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
      model,
      usage: usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, cost_usd: 0 },
      clip: getClipById(decision.clip_id),
    },
  };
}

/**
 * JEV System One 3 aşamalı klip yönlendiricisi (Aşama 1: Deterministik -> Aşama 2: LLM -> Aşama 3: Fallback).
 * @param {string} query
 * @param {object} [options]
 * @returns {Promise<{ decision: object, meta: object }>}
 */
export async function routeQuery(query, options = {}) {
  loadEnvFile();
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

  if (!options.deterministicOnly) {
    const llmResult = await routeWithLlm(query, options);
    if (llmResult.ok) {
      return finalizeDecision(llmResult.decision, t0, llmResult.usage, llmResult.model);
    }
    if (llmResult.errorCode !== "no_api_key") {
      return finalizeDecision(
        createFallbackDecision(llmResult.errorCode, llmResult.detail),
        t0,
        null,
        llmResult.model
      );
    }
  }

  // LLM anahtarı yoksa ve deterministik kısmi eşleşme yeterince güçlüyse kullan
  if (!options.forceLlm) {
    const pre = preprocessQuery(query);
    const threshold = Number(options.confidenceThreshold ?? process.env.ROUTER_CONFIDENCE_THRESHOLD ?? 0.6);
    if (pre.status === "ambiguous" && pre.bestMatch && pre.bestMatch.confidence >= threshold) {
      const clip = getClipById(pre.bestMatch.clip_id);
      const terms = pre.bestMatch.matchedTerms.slice(0, 3).join(", ");
      return finalizeDecision(
        {
          clip_id: clip.clip_id,
          category: clip.category,
          confidence: pre.bestMatch.confidence,
          reason: `Deterministik kısmi eşleşme (${clip.category_label}): ${terms}.`,
          fallback: false,
          layer: "keyword",
        },
        t0
      );
    }
  }

  return finalizeDecision(createFallbackDecision("no_match"), t0);
}
