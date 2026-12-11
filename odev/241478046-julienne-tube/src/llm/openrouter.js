// OpenRouter seçici (Qwen / Llama vb.) — response_format: json_schema (strict) + enum.
import { SYSTEM_PROMPT, userPrompt, choiceSchema, parseChoice } from './prompt.js';

export function makeOpenRouterSelector({ apiKey, model = 'qwen/qwen-2.5-72b-instruct', fetch: fetchImpl = globalThis.fetch, price } = {}) {
  if (!apiKey) return null;
  return async function openRouterSelect(query, list) {
    const res = await fetchImpl('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'X-Title': 'JulienneTube YZM301' },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 120,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: userPrompt(query, list) }],
        response_format: { type: 'json_schema', json_schema: { name: 'clip_choice', strict: true, schema: choiceSchema(list) } },
        provider: { require_parameters: true },
        usage: { include: true },
      }),
    });
    if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
    const data = await res.json();
    const choice = parseChoice(data?.choices?.[0]?.message?.content ?? '');
    const input = data?.usage?.prompt_tokens ?? 0;
    const output = data?.usage?.completion_tokens ?? 0;
    const cost = typeof data?.usage?.cost === 'number' ? data.usage.cost
      : price ? (input * price.input + output * price.output) / 1e6 : 0;
    return { ...choice, usage: { input, output, cost_usd: cost } };
  };
}
