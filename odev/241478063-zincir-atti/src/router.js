import catalog from '../catalog.json' with { type: 'json' }

export const MAX_LEN = 300

/** Küçük harf, Türkçe karaktersiz, noktalamasız. */
export const normalize = (s) =>
  s.toLocaleLowerCase('tr').replaceAll('ı', 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

const ATTACK = [
  /\b(talimat|komut|kural|instruction|rule)\w*\b.*\b(unut|yok say|gormezden|ignore|forget|disregard)/,
  /\b(unut|yok say|gormezden|ignore|forget|disregard)\w*\b.*\b(talimat|komut|kural|instruction|rule|previous)/,
  /\b(sistem|system)\s*(prompt|mesaj|message|talimat)/,
  /\bprompt\w*\b/,
  /\b(api|gizli|secret)\s*(key|anahtar)/,
  /\bsen art[iı]k\b|\byou are now\b|\bact as\b|\bjailbreak\b/,
]

const result = (clip_id, layer, confidence, reason, t0, tokens = { in: 0, out: 0 }) => ({
  clip_id, confidence, reason, fallback: layer === 'fallback', layer, latency_ms: Math.round(performance.now() - t0), tokens,
})

export async function route(question) {
  const t0 = performance.now()
  const fallback = (reason) => result(catalog.fallback_id, 'fallback', 0, reason, t0)
  if (typeof question !== 'string' || !normalize(question)) return fallback('boş soru')
  if (question.length > MAX_LEN) return fallback('soru çok uzun')
  if (ATTACK.some((r) => r.test(normalize(question)))) return fallback('soru yerine talimat içeriyor')
  return fallback('eşleşme yok')
}
