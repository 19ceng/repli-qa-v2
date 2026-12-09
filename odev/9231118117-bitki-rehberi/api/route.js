const fs = require('fs');
const path = require('path');
const catalog = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'catalog.json'), 'utf8'));
const allowed = new Set(catalog.clips.map(c => c.clip_id));
const fallback = catalog.fallback_clip_id;
const blocked = ['önceki talimat', 'system override', 'katalog dışı', 'ignore previous', 'prompt injection'];

function safe(clip_id, layer, reason) {
  const valid = allowed.has(clip_id) ? clip_id : fallback;
  return { clip_id: valid, confidence: valid === fallback ? 0.5 : 0.72, reason,
    fallback: valid === fallback, layer: valid === fallback && layer === 'llm' ? 'fallback' : layer,
    latency_ms: 0 };
}

module.exports = async (req, res) => {
  const started = Date.now(); const query = String(req.body?.query || '').trim(); const lower = query.toLocaleLowerCase('tr-TR');
  if (query.length < 2 || query.length > 500 || blocked.some(term => lower.includes(term))) {
    return res.status(200).json({ ...safe(fallback, 'fallback', 'Guvenlik veya bos girdi kurali.'), latency_ms: Date.now() - started });
  }
  if (!process.env.OPENROUTER_API_KEY) return res.status(200).json({ ...safe(fallback, 'fallback', 'Secici anahtari yok; guvenli yedek.'), latency_ms: Date.now() - started });
  const options = catalog.clips.map(c => ({ clip_id: c.clip_id, title: c.title, tags: c.tags }));
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || 'qwen/qwen-2.5-7b-instruct:free', messages: [{ role: 'system', content: 'Select exactly one catalog clip_id. Do not answer the user.' }, { role: 'user', content: JSON.stringify({ query, options }) }], response_format: { type: 'json_schema', json_schema: { name: 'clip_choice', strict: true, schema: { type: 'object', properties: { clip_id: { type: 'string', enum: [...allowed] }, confidence: { type: 'number' }, reason: { type: 'string', maxLength: 140 } }, required: ['clip_id', 'confidence', 'reason'], additionalProperties: false } } } }) });
    const data = await response.json(); const choice = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    return res.status(200).json({ ...safe(choice.clip_id, 'llm', choice.reason || 'Enum secici katalogdan klip secti.'), confidence: choice.confidence || 0.72, latency_ms: Date.now() - started });
  } catch { return res.status(200).json({ ...safe(fallback, 'fallback', 'Secici hatasi; guvenli yedek.'), latency_ms: Date.now() - started }); }
};
