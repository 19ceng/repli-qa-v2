import { clips } from './catalog.mjs';
import { createGeminiSelector } from './gemini.mjs';
import { createRouter } from './router.mjs';

const maxBodyBytes = 8192;
const decide = createRouter({
  catalog: clips,
  choose: createGeminiSelector({ apiKey: process.env.GEMINI_API_KEY })
});
const publicCatalog = clips.map(({ clip_id, source_url, start_s, end_s, title, credit }) =>
  ({ clip_id, source_url, start_s, end_s, title, credit }));

async function readJSON(request) {
  if (Number(request.headers.get('content-length')) > maxBodyBytes) {
    return { status: 413 };
  }
  if (!request.body) {
    return { status: 400 };
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        return { status: 413 };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { data: JSON.parse(text + decoder.decode()) };
  } catch {
    return { status: 400 };
  } finally {
    reader.releaseLock();
  }
}

const invalidRequest = 'UTF-8 JSON içinde bir query metni gönder.';

export async function handleRoute(request) {
  if (request.method !== 'POST') {
    return Response.json({ error: 'POST kullan.' }, { status: 405, headers: { Allow: 'POST' } });
  }
  const { data, status } = await readJSON(request);
  if (status === 413) {
    return Response.json({ error: 'İstek gövdesi 8 KiB sınırını aşıyor.' }, { status });
  }
  if (typeof data?.query !== 'string') {
    return Response.json({ error: invalidRequest }, { status: 400 });
  }
  return Response.json(await decide(data.query), { headers: { 'Cache-Control': 'no-store' } });
}

export function handleCatalog(request) {
  if (request.method !== 'GET') {
    return Response.json({ error: 'GET kullan.' }, { status: 405, headers: { Allow: 'GET' } });
  }
  return Response.json(publicCatalog);
}
