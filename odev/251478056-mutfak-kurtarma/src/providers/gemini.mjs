// Gemini Flash seçici (Google AI Studio API). Yapılandırılmış çıktı: clip_id bir enum, confidence bir sayı.
// Anahtar yalnızca sunucuda / yerel .env'de durur; tarayıcıya hiç gönderilmez.
import { SYSTEM_PROMPT, userPrompt, parseChoice } from './prompt.mjs';

// USD / 1M token, Google AI Studio ücretli (Standard) katman liste fiyatı, 24.12.2026'da
// aistudio.google.com/docs/pricing sayfasından okundu. Ücretsiz katmanda bu çağrılar 0 $'dır.
export const PRICES = {
  'gemini-3.5-flash-lite': { input: 0.30, output: 2.50 },
  'gemini-3.1-flash-lite': { input: 0.25, output: 1.50 },
  'gemini-3.6-flash': { input: 0.75, output: 3.75 },
  'gemini-2.5-flash-lite': { input: 0.10, output: 0.40 },
};

export function createGeminiModel({ apiKey = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' } = {}) {
  if (!apiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const usage = [];
  const fn = async ({ query, options, catalog, signal }) => {
    const body = {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt({ query, catalog }) }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: { clip_id: { type: 'STRING', enum: options }, confidence: { type: 'NUMBER' } },
          required: ['clip_id', 'confidence'],
        },
        // Seçim işi düşünme gerektirmez: Gemini 3 ailesinde "minimal" düşünme gecikmeyi ~2,5 sn'den ~0,8 sn'ye indirdi.
        ...(model.startsWith('gemini-3') ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {}),
      },
    };
    const res = await fetch(url, {
      method: 'POST', signal, body: JSON.stringify(body),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const u = data.usageMetadata ?? {};
    const price = PRICES[model] ?? { input: 0, output: 0 };
    const input = u.promptTokenCount ?? 0;
    const output = (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0);
    usage.push({ input, output, usd: (input * price.input + output * price.output) / 1e6 });
    return parseChoice(data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '');
  };
  fn.modelName = model;
  fn.usage = usage;
  return fn;
}
