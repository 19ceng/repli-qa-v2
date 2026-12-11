// Gemini Flash seçici — yapılandırılmış çıktı (responseSchema + enum).
import { SYSTEM_PROMPT, userPrompt, choiceSchema, parseChoice } from './prompt.js';

// USD / 1M token — Gemini 3.1 Flash-Lite ücretli (Standard) katman liste fiyatı (ai.google.dev/gemini-api/docs/pricing, Aralık 2026).
// Ücretsiz katmanda gerçek fatura 0 $'dır; rapordaki maliyet "ücretli olsaydı" üst sınırıdır.
export const GEMINI_PRICE = { input: 0.25, output: 1.50 };

export function makeGeminiSelector({ apiKey, model = 'gemini-3.1-flash-lite', fetch: fetchImpl = globalThis.fetch, price = GEMINI_PRICE } = {}) {
  if (!apiKey) return null;
  return async function geminiSelect(query, list) {
    const { additionalProperties, ...schema } = choiceSchema(list); // Gemini şeması additionalProperties desteklemez
    const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt(query, list) }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 512, responseMimeType: 'application/json', responseSchema: schema },
      }),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    const choice = parseChoice(text);
    const input = data?.usageMetadata?.promptTokenCount ?? 0;
    const output = (data?.usageMetadata?.candidatesTokenCount ?? 0) + (data?.usageMetadata?.thoughtsTokenCount ?? 0);
    return { ...choice, usage: { input, output, cost_usd: (input * price.input + output * price.output) / 1e6 } };
  };
}
