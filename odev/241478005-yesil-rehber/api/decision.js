import catalog from '../src/catalog.js';
import { createGemini } from '../src/gemini.js';
import { createRouter } from '../src/router.js';

const maxRequestBytes = 4096;

async function readQuestion(request) {
  const reader = request.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxRequestBytes) {
        await reader.cancel();
        return;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode())?.question;
  } catch {
    return undefined;
  } finally {
    reader.releaseLock();
  }
}

export function createDecisionHandler(route) {
  return async (request) => {
    const startedAt = performance.now();
    const headers = { 'Cache-Control': 'no-store' };
    if (request.method !== 'POST') {
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } });
    }
    const question = await readQuestion(request);
    return Response.json(await route(question, startedAt), { headers });
  };
}

const gemini = createGemini({
  apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || undefined,
  onUsage: (counts) => console.info(JSON.stringify({ event: 'gemini_usage', ...counts })),
});

export default { fetch: createDecisionHandler(createRouter(catalog, gemini)) };
