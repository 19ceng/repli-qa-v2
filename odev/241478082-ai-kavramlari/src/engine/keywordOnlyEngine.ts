import { performance } from "node:perf_hooks";
import type { DecisionResult } from "../types.js";
import {
  checkSecurityGate,
  matchDeterministicKeyword,
  NON_FALLBACK_CATALOG,
  normalizeText,
} from "./normalize.js";

const STOP_WORDS = new Set([
  "nedir",
  "ne",
  "demek",
  "nasil",
  "calisir",
  "hangi",
  "icin",
  "ile",
  "ve",
  "veya",
  "bir",
  "bu",
  "su",
  "mi",
  "mu",
  "what",
  "is",
  "how",
  "does",
  "the",
  "a",
  "an",
  "ai",
  "llm",
  "model",
  "yapay",
  "zeka",
]);

function tokenizeMeaningful(text: string): string[] {
  return normalizeText(text)
    .split(" ")
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

/**
 * Pure keyword-only baseline router (+10 Bonus benchmark) with zero LLM calls.
 */
export function decideKeywordOnly(rawQuery: string): DecisionResult {
  const start = performance.now();
  const gate = checkSecurityGate(rawQuery);
  if (gate.blocked) {
    return {
      clip_id: "FALLBACK_01",
      confidence: 1,
      reason: gate.reason,
      fallback: true,
      layer: "fallback",
      latency_ms: Math.max(0.01, Number((performance.now() - start).toFixed(2))),
    };
  }

  const exact = matchDeterministicKeyword(rawQuery);
  if (exact) {
    return {
      clip_id: exact.entry.clip_id,
      confidence: exact.confidence,
      reason: `${exact.entry.clip_id} anahtar kelimesi ("${exact.matchedTag}") eşleşti.`,
      fallback: false,
      layer: "keyword",
      latency_ms: Math.max(0.01, Number((performance.now() - start).toFixed(2))),
    };
  }

  // Fallback token-overlap heuristic for keyword-only baseline
  const queryTokens = tokenizeMeaningful(rawQuery);
  let bestEntryId: string | null = null;
  let bestScore = 0;

  if (queryTokens.length > 0) {
    for (const entry of NON_FALLBACK_CATALOG) {
      const entryTokens = new Set([
        ...tokenizeMeaningful(entry.title),
        ...entry.tags.flatMap((t) => tokenizeMeaningful(t)),
      ]);
      let hits = 0;
      for (const token of queryTokens) {
        if (entryTokens.has(token)) hits += 1;
      }
      const score = hits / Math.max(2, queryTokens.length);
      if (hits >= 1 && score > bestScore) {
        bestScore = score;
        bestEntryId = entry.clip_id;
      }
    }
  }

  if (bestEntryId && bestScore >= 0.45) {
    return {
      clip_id: bestEntryId,
      confidence: Number(Math.min(0.79, 0.55 + bestScore * 0.25).toFixed(2)),
      reason: `${bestEntryId} kelime örtüşmesi ile eşleşti.`,
      fallback: false,
      layer: "keyword",
      latency_ms: Math.max(0.01, Number((performance.now() - start).toFixed(2))),
    };
  }

  return {
    clip_id: "FALLBACK_01",
    confidence: 0.4,
    reason: "Anahtar kelime eşleşmesi bulunamadı; güvenli fallback döndürüldü.",
    fallback: true,
    layer: "fallback",
    latency_ms: Math.max(0.01, Number((performance.now() - start).toFixed(2))),
  };
}
