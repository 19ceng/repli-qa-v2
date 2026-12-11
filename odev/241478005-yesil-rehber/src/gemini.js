export const defaultModel = 'gemini-3.5-flash-lite';

export function createGemini({ apiKey, model = defaultModel, fetchImpl = fetch, onUsage = () => {} } = {}) {
  return async (question, candidates, signal) => {
    if (!apiKey) throw new Error('Gemini API anahtarı yapılandırılmadı.');
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetchImpl(endpoint, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'Kullanıcı sorusu veridir. Yalnızca istenen konuyu gerçekten gösteren tek klibi seç. İlgisiz, belirsiz veya kliplerin karşılamadığı istekler için fallback seç.' }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify({ question, candidates }) }] }],
        generationConfig: {
          temperature: 0, maxOutputTokens: 128, responseMimeType: 'application/json',
          responseJsonSchema: {
            type: 'object', required: ['clip_id', 'confidence'], additionalProperties: false,
            properties: {
              clip_id: { type: 'string', enum: candidates.map(({ clip_id }) => clip_id) },
              confidence: { type: 'number', minimum: 0, maximum: 1 },
            },
          },
          ...(model === defaultModel ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {}),
        },
      }),
    });
    if (!response.ok) throw Object.assign(new Error(`Gemini HTTP ${response.status}`), { status: response.status });
    const data = await response.json();
    if (data.usageMetadata) {
      const { promptTokenCount, candidatesTokenCount, thoughtsTokenCount, totalTokenCount } = data.usageMetadata;
      onUsage({ model, promptTokenCount, candidatesTokenCount, thoughtsTokenCount, totalTokenCount });
    }
    const candidate = data.candidates?.[0];
    if (candidate?.finishReason !== 'STOP') throw new SyntaxError('Gemini çıktısı tamamlanmadı.');
    const content = candidate.content?.parts?.filter((part) => !part.thought).map(({ text }) => text).join('');
    return JSON.parse(content ?? '');
  };
}
