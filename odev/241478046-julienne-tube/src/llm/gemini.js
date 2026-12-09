// Gemini Flash seçici — yapılandırılmış çıktı (responseSchema + enum).
import { SYSTEM_PROMPT, userPrompt, choiceSchema, parseChoice } from './prompt.js';

// USD / 1M token. Ücretli katman liste fiyatı; ücretsiz katmanda gerçek maliyet 0 $'dır (eval raporunda ikisi de yazılır).
export const GEMINI_PRICE = { input: 0.10, output: 0.40 };

export function makeGeminiSelector({ apiKey, model = 'gemini-2.5-flash-lite', fetch: fetchImpl = globalThis.fetch, price = GEMINI_PRICE } = {}) {
  if (!apiKey) return null;
  return async function geminiSelect(query, list) {
    const { additionalProperties, ...schema } = choiceSchema(list); // Gemini şeması additionalProperties desteklemez
    const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt(query, list) }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 120, responseMimeType: 'application/json', responseSchema: schema },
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
