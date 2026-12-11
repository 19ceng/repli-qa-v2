// Stage 2 (alternative, for the router comparison): OpenRouter with a strict JSON schema enum.
import { SYSTEM_PROMPT, userPrompt, parseChoice } from './prompt.js';
import { costUsd } from '../pricing.js';

export const OPENROUTER_DEFAULT_MODEL = 'qwen/qwen3.8-flash';
const URL = 'https://openrouter.ai/api/v1/chat/completions';

export function openrouterSelector({ apiKey, model = OPENROUTER_DEFAULT_MODEL, fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('OPENROUTER_API_KEY missing');
  return async function select({ query, options }) {
    const body = {
      model,
      temperature: 0,
      max_tokens: 120,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt(query, options) },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'clip_choice',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              clip_id: { type: 'string', enum: options.map((o) => o.clip_id) },
              reason: { type: 'string' },
            },
            required: ['clip_id', 'reason'],
            additionalProperties: false,
          },
        },
      },
      reasoning: { enabled: false },
      usage: { include: true },
    };
    const res = await fetchImpl(URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content ?? '';
    const u = data.usage || {};
    const input = u.prompt_tokens || 0;
    const output = u.completion_tokens || 0;
    const cost = typeof u.cost === 'number' ? u.cost : costUsd(model, input, output);
    return { ...parseChoice(text), usage: { input_tokens: input, output_tokens: output, cost_usd: cost } };
  };
}
