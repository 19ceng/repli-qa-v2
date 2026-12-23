// OpenAI-compatible chat client used as the router's last decision layer.
// The model only ever sees the question and clip_id + title + tags; it can only pick an id.

const SYSTEM = [
  'Sen bir klip seçicisin. Elektrikle ilgili "bunu yaparsam ne olur" türü bir soruya en uygun klibi listeden seç.',
  'Yalnız listedeki clip_id değerlerinden birini döndür. Hiçbir klip uymuyorsa yedek klibi seç.',
  'Kendi cevabını yazma; reason alanına en fazla bir kısa cümleyle neden bu klibi seçtiğini yaz.',
].join('\n');

// JSON mode (no schema) for providers without structured outputs, e.g. Ollama Cloud.
// Names the fields only; no sample values the model could copy.
const JSON_MODE_RULE =
  'Yanıtı yalnız bir JSON nesnesi olarak ver. Nesnede iki alan olsun: clip_id (listedeki kimliklerden biri) ve reason (kısa gerekçe).';

/** Catalog lines the model may see: id, title and tags only. */
export function catalogLines(catalog) {
  return catalog.clips
    .map((c) => {
      const role = c.clip_id === catalog.fallback_clip_id ? ' (yedek)' : '';
      return `${c.clip_id}${role} | ${c.title} | ${c.tags.join(', ')}`;
    })
    .join('\n');
}

export function buildRequest(query, catalog, model, { responseFormat = 'json_schema' } = {}) {
  const ids = catalog.clips.map((c) => c.clip_id);
  const jsonMode = responseFormat === 'json_object';
  return {
    model,
    temperature: 0,
    max_tokens: 120,
    messages: [
      { role: 'system', content: jsonMode ? `${SYSTEM}\n${JSON_MODE_RULE}` : SYSTEM },
      { role: 'user', content: `Klipler:\n${catalogLines(catalog)}\n\nSoru: ${query}` },
    ],
    response_format: jsonMode ? { type: 'json_object' } : {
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

// Short, key-free reason from an error response (OpenAI-style {error:{message}} or Gemini's [{error:{...}}]).
async function providerError(res, apiKey) {
  let text = '';
  let status = null;
  try {
    text = await res.text();
    const body = JSON.parse(text);
    const err = (Array.isArray(body) ? body[0] : body)?.error;
    if (err?.message) text = [err.status, err.message].filter(Boolean).join(' ');
    // A fixed status word such as INVALID_ARGUMENT or FAILED_PRECONDITION; safe to show to users.
    if (typeof err?.status === 'string' && /^[A-Z][A-Z_]{2,40}$/.test(err.status)) status = err.status;
  } catch {}
  if (typeof apiKey === 'string' && apiKey.length >= 8) text = text.split(apiKey).join('[anahtar]');
  return { text: text.replace(/\s+/g, ' ').trim().slice(0, 300) || 'boş gövde', status };
}

export const KEY_CHARS = 'model anahtarı geçersiz karakter içeriyor';

/**
 * @returns {(input: { query: string, catalog: object }) => Promise<string>}
 * Throws on timeout, HTTP error or an empty reply; the router turns that into the fallback clip.
 */
export function createLlm({ apiKey, model, baseUrl, timeoutMs = 2200, responseFormat, fetch = globalThis.fetch, onUsage }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  // A pasted key with a line break or a non-ASCII character cannot go into a header; Node's error
  // message would quote the key, so the request is refused here with a key-free message.
  const badKey = Boolean(apiKey) && /[^\x21-\x7e]/.test(apiKey);
  // Real keys are long; masking a very short value would corrupt every message that contains its letters.
  const maskable = typeof apiKey === 'string' && apiKey.length >= 8;
  const mask = (text) => (maskable ? String(text).split(apiKey).join('[anahtar]') : String(text));
  return async ({ query, catalog }) => {
    if (badKey) throw new Error(KEY_CHARS);
    const headers = { 'content-type': 'application/json' };
    if (apiKey) headers.authorization = `Bearer ${apiKey}`;
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildRequest(query, catalog, model, { responseFormat })),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      // Keep name and cause (timeout, connection codes) but never the key, in the message or the cause.
      const leaks = (t) => maskable && typeof t === 'string' && t.includes(apiKey);
      if (err && (leaks(err.message) || leaks(err.cause?.message))) {
        const cause = err.cause ? Object.assign(new Error(mask(err.cause.message ?? '')), { code: err.cause.code }) : undefined;
        const safe = new Error(mask(err.message), { cause });
        safe.name = err.name;
        throw safe;
      }
      throw err;
    }
    if (!res.ok) {
      const { text, status } = await providerError(res, apiKey);
      throw Object.assign(new Error(`model HTTP ${res.status}: ${text}`), { providerStatus: status });
    }
    const data = await res.json();
    if (data.usage) onUsage?.(data.usage);
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('model boş yanıt verdi');
    return content;
  };
}
