// Gemini Flash seçici. responseSchema içindeki ENUM, modelin katalog dışı id döndürmesini engeller.
import { SYSTEM_PROMPT, buildUserPrompt, priceUsd, pricingFromEnv } from './llm_common.js';

export function createGeminiSelector({ env = process.env, fetchImpl = fetch } = {}) {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite'; // fiyat/ad değişebilir: .env ile ez
  const pricing = pricingFromEnv(env, 'GEMINI');
  return {
    name: `gemini:${model}`,
    async select(question, candidates) {
      const ids = [...candidates.map((c) => c.clip_id), 'NONE'];
      const body = {
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: buildUserPrompt(question, candidates) }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 200,
          thinkingConfig: { thinkingLevel: env.GEMINI_THINKING_LEVEL || 'minimal' },
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              clip_id: { type: 'STRING', enum: ids },
              confidence: { type: 'NUMBER' },
              reason: { type: 'STRING' },
            },
            required: ['clip_id', 'confidence', 'reason'],
          },
        },
      };
      const res = await fetchImpl(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify(body) },
      );
      if (!res.ok) {
        let detail = '';
        try { detail = (await res.json())?.error?.message ?? ''; } catch { /* gövde yok */ }
        throw new Error(`gemini http ${res.status} ${detail}`.slice(0, 140));
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = JSON.parse(text);
      const inTok = data?.usageMetadata?.promptTokenCount ?? 0;
      const outTok = (data?.usageMetadata?.candidatesTokenCount ?? 0) + (data?.usageMetadata?.thoughtsTokenCount ?? 0);
      return { ...parsed, usage: { input_tokens: inTok, output_tokens: outTok, cost_usd: priceUsd(inTok, outTok, pricing) } };
    },
  };
}
