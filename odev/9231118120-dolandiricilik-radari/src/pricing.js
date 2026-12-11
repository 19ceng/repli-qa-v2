// USD per 1M tokens (input, output). Sources: ai.google.dev/gemini-api/docs/pricing and
// openrouter.ai/api/v1/models, checked 11 Dec 2026. Free-tier calls cost $0 but we report
// the paid-tier price so the number means something at scale.
export const PRICES = {
  'gemini-3.1-flash-lite': { input: 0.25, output: 1.5 },
  'gemini-2.5-flash-lite': { input: 0.1, output: 0.4 },
  'gemini-3.5-flash': { input: 1.5, output: 9.0 },
  'qwen/qwen3.8-flash': { input: 0.113, output: 0.382 },
};

export function costUsd(model, inputTokens, outputTokens) {
  const p = PRICES[model];
  if (!p) return 0;
  return (inputTokens * p.input + outputTokens * p.output) / 1e6;
}
