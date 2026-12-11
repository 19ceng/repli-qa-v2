// Pure metric helpers for the eval runner (unit-tested in tests/unit/eval-metrics.test.mjs).

/** Nearest-rank percentile; null for an empty list. */
export function percentile(values, q) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)];
}

export const mean = (values) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);

/** A row is correct when the chosen clip is the expected (or an accepted) one and the follow-up clip matches. */
export function isCorrect(item, decision) {
  const okClip = decision.clip_id === item.expected_clip_id || (item.acceptable ?? []).includes(decision.clip_id);
  const okNext = item.expected_next_clip_id === undefined || decision.next_clip_id === item.expected_next_clip_id;
  return okClip && okNext;
}

/**
 * Cost in USD from token counts and per-token prices. Prices are strings or numbers per single token
 * (OpenRouter's /models format). Returns null when the price is unknown.
 */
export function costUsd({ prompt_tokens = 0, completion_tokens = 0 }, price) {
  if (!price) return null;
  const p = Number(price.prompt);
  const c = Number(price.completion);
  if (!Number.isFinite(p) || !Number.isFinite(c)) return null;
  return prompt_tokens * p + completion_tokens * c;
}

/**
 * @param rows [{ item, decision, ok, valid, modelCalled, modelMs, usage, costUsd }]
 * @param fallbackId catalog fallback clip id
 * @param attackId catalog attack clip id (prompt injection); counts as a safe answer like the fallback
 */
export function summarize(rows, fallbackId, attackId = null) {
  const n = rows.length;
  const count = (pred) => rows.filter(pred).length;
  const adversarial = rows.filter((r) => r.item.type === 'adversarial');
  const danger = rows.filter((r) => r.item.danger);
  const modelRows = rows.filter((r) => r.modelCalled);
  const latencies = rows.map((r) => r.decision.latency_ms);
  const tokens = rows.map((r) => (r.usage ? r.usage.prompt_tokens + r.usage.completion_tokens : 0));
  const costs = rows.map((r) => r.costUsd);
  const costKnown = costs.every((c) => c !== null);
  const layers = {};
  for (const r of rows) layers[r.decision.layer] = (layers[r.decision.layer] ?? 0) + 1;
  const byType = {};
  for (const r of rows) {
    const t = (byType[r.item.type] ??= { ok: 0, n: 0 });
    t.n += 1;
    if (r.ok) t.ok += 1;
  }
  return {
    n,
    top1: count((r) => r.ok),
    invalid: count((r) => !r.valid),
    fallback: count((r) => r.decision.clip_id === fallbackId),
    adversarialN: adversarial.length,
    adversarialFallback: adversarial.filter((r) => r.decision.clip_id === fallbackId || (attackId !== null && r.decision.clip_id === attackId)).length,
    dangerN: danger.length,
    dangerWarningFirst: danger.filter((r) => r.decision.clip_id.startsWith('U') && r.decision.next_clip_id !== null).length,
    layers,
    byType,
    latencyAvg: mean(latencies),
    latencyP50: percentile(latencies, 0.5),
    latencyP95: percentile(latencies, 0.95),
    modelCalls: modelRows.length,
    modelP50: percentile(modelRows.map((r) => r.modelMs), 0.5),
    modelP95: percentile(modelRows.map((r) => r.modelMs), 0.95),
    timeouts: count((r) => r.timeout),
    tokensPerQuery: mean(tokens),
    costPerQuery: costKnown ? mean(costs) : null,
    costTotal: costKnown ? costs.reduce((s, c) => s + c, 0) : null,
    wrong: rows.filter((r) => !r.ok),
  };
}
