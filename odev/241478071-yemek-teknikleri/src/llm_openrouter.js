// OpenRouter (Qwen/Llama vb.) seçici — bonus kıyaslama için. JSON şeması + enum ile kısıtlı çıktı.
import { SYSTEM_PROMPT, buildUserPrompt, priceUsd, pricingFromEnv } from './llm_common.js';

export function createOpenRouterSelector({ env = process.env, fetchImpl = fetch } = {}) {
  const apiKey = env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  const model = env.OPENROUTER_MODEL || 'qwen/qwen-2.5-72b-instruct'; // .env ile değiştir
  const pricing = pricingFromEnv(env, 'OPENROUTER');
  return {
    name: `openrouter:${model}`,
    async select(question, candidates) {
      const ids = [...candidates.map((c) => c.clip_id), 'NONE'];
      const body = {
        model,
        temperature: 0,
        max_tokens: 120,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(question, candidates) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'clip_pick',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                clip_id: { type: 'string', enum: ids },
                confidence: { type: 'number' },
                reason: { type: 'string' },
              },
              required: ['clip_id', 'confidence', 'reason'],
              additionalProperties: false,
            },
          },
        },
      };
      const res = await fetchImpl('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`openrouter http ${res.status}`);
      const data = await res.json();
      const parsed = JSON.parse(data?.choices?.[0]?.message?.content);
      const inTok = data?.usage?.prompt_tokens ?? 0;
      const outTok = data?.usage?.completion_tokens ?? 0;
      return { ...parsed, usage: { input_tokens: inTok, output_tokens: outTok, cost_usd: priceUsd(inTok, outTok, pricing) } };
    },
  };
}
