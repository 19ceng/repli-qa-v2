// Aşama 2 LLM sağlayıcıları. Her sağlayıcı aynı imzayı döndürür:
//   llm({ system, user, schema }, { signal }) -> { clip_id, confidence, reason, usage }
// Çıktı JSON şeması/enum ile kısıtlanır; motor yine de clip_id'yi katalogla ayrıca doğrular.

// Liste fiyatı, 1M token başına USD (ücretli katman). Ücretsiz katmanda gerçek fatura 0'dır;
// raporda "ücretli olsaydı" maliyeti gösterilir. Kaynak: ai.google.dev/gemini-api/docs/pricing
export const GEMINI_PRICES = {
  'gemini-3.5-flash-lite': { input: 0.15, output: 1.25 },
};

const PLACEHOLDER = /^your_.*_here$/;
const hasKey = (k) => typeof k === 'string' && k.trim() !== '' && !PLACEHOLDER.test(k.trim());

async function postJson(fetchImpl, url, headers, body, signal) {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`LLM HTTP ${res.status}: ${detail}`);
  }
  return res.json();
}

// Standart JSON Schema -> Gemini responseSchema (OpenAPI alt kümesi: büyük harf tipler, additionalProperties yok)
function toGeminiSchema(schema) {
  const out = { type: String(schema.type).toUpperCase() };
  if (schema.enum) out.enum = schema.enum;
  if (schema.properties) {
    out.properties = Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, toGeminiSchema(v)]));
    out.propertyOrdering = Object.keys(schema.properties);
  }
  if (schema.required) out.required = schema.required;
  return out;
}

export function createGemini({ apiKey, model = 'gemini-3.5-flash-lite', thinking = 'minimal', prices, fetchImpl = fetch }) {
  const price = prices ?? GEMINI_PRICES[model] ?? { input: 0, output: 0 };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  return async function geminiSelect({ system, user, schema }, { signal } = {}) {
    const generationConfig = {
      temperature: 0,
      maxOutputTokens: 120,
      responseMimeType: 'application/json',
      responseSchema: toGeminiSchema(schema),
    };
    if (thinking) generationConfig.thinkingConfig = { thinkingLevel: thinking };

    const data = await postJson(
      fetchImpl,
      url,
      { 'x-goog-api-key': apiKey },
      { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig },
      signal,
    );
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    const meta = data?.usageMetadata ?? {};
    const input = meta.promptTokenCount ?? 0;
    const output = (meta.candidatesTokenCount ?? 0) + (meta.thoughtsTokenCount ?? 0);
    return {
      ...JSON.parse(text),
      usage: { provider: 'gemini', model, input_tokens: input, output_tokens: output, cost_usd: (input * price.input + output * price.output) / 1e6 },
    };
  };
}

export function createOpenRouter({ apiKey, model = 'qwen/qwen-2.5-7b-instruct', prices, fetchImpl = fetch }) {
  return async function openRouterSelect({ system, user, schema }, { signal } = {}) {
    const data = await postJson(
      fetchImpl,
      'https://openrouter.ai/api/v1/chat/completions',
      { Authorization: `Bearer ${apiKey}`, 'X-Title': 'VAR Odasi (YZM301)' },
      {
        model,
        temperature: 0,
        max_tokens: 120,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'clip_selection', strict: true, schema } },
        provider: { require_parameters: true },
      },
      signal,
    );
    const u = data?.usage ?? {};
    const input = u.prompt_tokens ?? 0;
    const output = u.completion_tokens ?? 0;
    const cost = Number.isFinite(u.cost) ? u.cost : prices ? (input * prices.input + output * prices.output) / 1e6 : 0;
    return {
      ...JSON.parse(data?.choices?.[0]?.message?.content ?? ''),
      usage: { provider: 'openrouter', model, input_tokens: input, output_tokens: output, cost_usd: cost },
    };
  };
}

// Ortam değişkenlerinden sağlayıcı kurar. Gerçek anahtar yoksa null (motor güvenli fallback'e düşer).
export function createLlmFromEnv(env = process.env, provider = env.LLM_PROVIDER || 'gemini') {
  if (provider === 'openrouter') {
    return hasKey(env.OPENROUTER_API_KEY)
      ? createOpenRouter({ apiKey: env.OPENROUTER_API_KEY.trim(), model: env.OPENROUTER_MODEL || undefined })
      : null;
  }
  return hasKey(env.GEMINI_API_KEY)
    ? createGemini({
        apiKey: env.GEMINI_API_KEY.trim(),
        model: env.GEMINI_MODEL || undefined,
        thinking: env.GEMINI_THINKING ?? 'minimal',
      })
    : null;
}
