// POST /api/decide: Web standardı Request -> Response. Vercel fonksiyonu ve yerel sunucu bunu paylaşır.
// API anahtarı yalnızca sunucuda (process.env) kalır; istemciye asla gönderilmez.
import { decide } from './engine.js';

const MAX_BODY_BYTES = 8 * 1024;
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });

// Gövde okunamazsa ya da bozuksa boş soru sayılır: motor bunu güvenli fallback'e çevirir.
async function readQuery(request) {
  try {
    const text = await request.text();
    if (!text || text.length > MAX_BODY_BYTES) return { query: text ? 'x'.repeat(1000) : '', mode: 'jev' };
    const body = JSON.parse(text);
    return { query: typeof body?.query === 'string' ? body.query : '', mode: body?.mode === 'keyword' ? 'keyword' : 'jev' };
  } catch {
    return { query: '', mode: 'jev' };
  }
}

export async function handleDecide(request, { catalog, llm = null, timeoutMs } = {}) {
  if (request.method === 'GET') {
    return json(200, { ok: true, clips: catalog.clips.length, llm: typeof llm === 'function' });
  }
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST (ve sağlık için GET) desteklenir.' });

  const { query, mode } = await readQuery(request);
  const decision = await decide(query, { catalog, llm, timeoutMs, mode });
  return json(200, decision);
}
