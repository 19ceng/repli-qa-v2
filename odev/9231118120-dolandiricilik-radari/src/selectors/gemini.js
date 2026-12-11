// Stage 2 (default): Gemini Flash-Lite, output constrained by responseSchema enum.
import { SYSTEM_PROMPT, userPrompt, parseChoice } from './prompt.js';
import { costUsd } from '../pricing.js';

export const GEMINI_DEFAULT_MODEL = 'gemini-3.1-flash-lite';
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export function geminiSelector({ apiKey, model = GEMINI_DEFAULT_MODEL, fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');
  return async function select({ query, options }) {
    const body = {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt(query, options) }] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 120,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            clip_id: { type: 'STRING', enum: options.map((o) => o.clip_id) },
            reason: { type: 'STRING' },
          },
          required: ['clip_id', 'reason'],
        },
        // Selection needs no long reasoning: keep thinking minimal for latency and cost.
        thinkingConfig: model.startsWith('gemini-2.5') ? { thinkingBudget: 0 } : { thinkingLevel: 'MINIMAL' },
      },
    };
    const res = await fetchImpl(`${BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ?? '';
    const u = data.usageMetadata || {};
    const input = u.promptTokenCount || 0;
    const output = (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0);
    return { ...parseChoice(text), usage: { input_tokens: input, output_tokens: output, cost_usd: costUsd(model, input, output) } };
  };
}
