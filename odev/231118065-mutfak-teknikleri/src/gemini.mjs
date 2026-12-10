export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function createGeminiSelector({ apiKey, request = fetch, recordUsage } = {}) {
  return async (query, catalog, signal) => {
    if (!apiKey) {
      throw new Error('Gemini anahtarı yapılandırılmamış.');
    }

    const candidates = catalog.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));
    const response = await request(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: JSON.stringify({ query, catalog: candidates }) }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: 'object',
              properties: {
                clip_id: {
                  type: 'string',
                  description: 'Soruda adı verilen ya da tarifi yapılan tekniği gösteren tek klip kimliği. Sadece malzeme adı verilmişse, genel bir örnek istenmişse veya birden çok teknik uygunsa FALLBACK seç.',
                  enum: candidates.map(({ clip_id }) => clip_id)
                }
              },
              required: ['clip_id'],
              additionalProperties: false
            },
            maxOutputTokens: 128
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini isteği başarısız oldu (${response.status}).`);
    }

    const payload = await response.json();
    recordUsage?.(payload.usageMetadata);

    const candidate = payload.candidates?.[0];
    if (candidate?.finishReason !== 'STOP') {
      throw new Error('Gemini klip seçimini tamamlayamadı.');
    }

    const decisionText = candidate.content?.parts
      ?.filter(({ thought, text }) => !thought && typeof text === 'string')
      .map(({ text }) => text)
      .join('') ?? '';
    return JSON.parse(decisionText);
  };
}
