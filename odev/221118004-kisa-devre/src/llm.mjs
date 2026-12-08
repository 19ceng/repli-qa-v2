// OpenAI-compatible chat client used as the router's last decision layer.
// The model only ever sees the question and clip_id + title + tags; it can only pick an id.

const SYSTEM = [
  'Sen bir klip seçicisin. Elektrikle ilgili "... yaparsam ne olur?" sorusuna en uygun klibi listeden seç.',
  'Yalnız listedeki clip_id değerlerinden birini döndür. Hiçbir klip uymuyorsa yedek klibi seç.',
  'Kendi cevabını yazma; reason alanına en fazla bir kısa cümleyle neden bu klibi seçtiğini yaz.',
].join('\n');

/** Catalog lines the model may see: id, title and tags only. */
export function catalogLines(catalog) {
  return catalog.clips
    .map((c) => {
      const role = c.clip_id === catalog.fallback_clip_id ? ' (yedek)' : '';
      return `${c.clip_id}${role} | ${c.title} | ${c.tags.join(', ')}`;
    })
    .join('\n');
}

export function buildRequest(query, catalog, model) {
  const ids = catalog.clips.map((c) => c.clip_id);
  return {
    model,
    temperature: 0,
    max_tokens: 120,
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: `Klipler:\n${catalogLines(catalog)}\n\nSoru: ${query}` },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'clip_choice',
        strict: true,
        schema: {
          type: 'object',
          properties: {
            clip_id: { type: 'string', enum: ids },
            reason: { type: 'string', maxLength: 120 },
          },
          required: ['clip_id', 'reason'],
          additionalProperties: false,
        },
      },
    },
  };
}

/**
 * @returns {(input: { query: string, catalog: object }) => Promise<string>}
 * Throws on timeout, HTTP error or an empty reply; the router turns that into the fallback clip.
 */
export function createLlm({ apiKey, model, baseUrl, timeoutMs = 2200, fetch = globalThis.fetch, onUsage }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  return async ({ query, catalog }) => {
    const headers = { 'content-type': 'application/json' };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(buildRequest(query, catalog, model)),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`model HTTP ${res.status}`);
    const data = await res.json();
    if (data.usage) onUsage?.(data.usage);
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('model boş yanıt verdi');
    return content;
  };
}
