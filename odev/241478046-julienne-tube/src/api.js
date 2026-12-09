// HTTP katmanı: route() kararını alır, katalogdaki kaydın OYNATMA alanlarını ekler. Başka hiçbir şey eklemez.
import { route } from './router.js';

export function playable(rec) {
  return {
    clip_id: rec.clip_id,
    title: rec.title,
    channel: rec.channel,
    source_url: rec.source_url,
    embed_url: `https://www.youtube.com/embed/${rec.video_id}?start=${rec.start_s}&end=${rec.end_s}&autoplay=1&rel=0`,
    start_s: rec.start_s,
    end_s: rec.end_s,
  };
}

export function createHandler({ catalog, selector, timeoutMs, routerName }) {
  const byId = new Map(catalog.map((c) => [c.clip_id, c]));
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'method not allowed' });
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
    const q = req.method === 'GET' ? req.query?.q : body?.q;
    const d = await route(typeof q === 'string' ? q : '', { catalog, selector, timeoutMs });
    const { clip_id, confidence, reason, fallback, layer, latency_ms, tokens, cost_usd } = d;
    return res.status(200).json({ clip_id, confidence, reason, fallback, layer, latency_ms, tokens, cost_usd, router: routerName, clip: playable(byId.get(clip_id)) });
  };
}
