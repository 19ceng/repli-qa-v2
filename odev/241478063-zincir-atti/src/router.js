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

const clips = catalog.clips.filter((c) => c.clip_id !== catalog.fallback_id)

const rules = clips.flatMap((c) => c.keywords.map((k) => ({ id: c.clip_id, parts: k.split(' ') })))
const has = (words, stem) => words.some((w) => w.startsWith(stem))

/** Kökleri eşleşen kurallar. En çok köklü kural kazanır; eşitlikte karar yok. */
export function byKeyword(words) {
  const best = new Map()
  for (const r of rules)
    if (r.parts.every((p) => has(words, p)) && r.parts.length > (best.get(r.id)?.length ?? 0)) best.set(r.id, r.parts)
  const ranked = [...best].sort((a, b) => b[1].length - a[1].length)
  return ranked.length && ranked[0][1].length > (ranked[1]?.[1].length ?? 0) ? { id: ranked[0][0], parts: ranked[0][1] } : null
}

const SHORTLIST = 12
// Her soruda geçebilen kelimeler aday seçerken sayılmaz.
const COMMON = new Set('bisiklet bir var yok nasil neden nedir hangi zaman icin ama kadar sonra once ile gibi cok daha kendi bunu'.split(' ').map((w) => w.slice(0, 5)))
const stems = (s) => [...new Set(normalize(s).split(' ').filter((w) => w.length > 2).map((w) => w.slice(0, 5)).filter((w) => !COMMON.has(w)))]
const index = clips.map((c) => ({ clip: { clip_id: c.clip_id, title: c.title, tags: c.tags }, stems: stems([c.title, ...c.tags].join(' ')) }))

/** Token tasarrufu: soruyla ortak kökü olan klipler. Hiç yoksa bütün katalog. */
export function shortlist(question) {
  const q = stems(question)
  const same = (a, b) => a.startsWith(b) || b.startsWith(a)
  const scored = index.map((x) => ({ clip: x.clip, n: q.filter((s) => x.stems.some((t) => same(s, t))).length })).filter((x) => x.n)
  return (scored.length ? scored.sort((a, b) => b.n - a.n).slice(0, SHORTLIST) : index).map((x) => x.clip)
}

const withTimeout = async (run, ms) => {
  const ctl = new AbortController()
  let timer
  const limit = new Promise((_, reject) => { timer = setTimeout(() => { ctl.abort(); reject(new Error('zaman aşımı')) }, ms) })
  try { return await Promise.race([run(ctl.signal), limit]) } finally { clearTimeout(timer) }
}

const result = (clip_id, layer, confidence, reason, t0, tokens = { in: 0, out: 0 }) => ({
  clip_id, confidence, reason, fallback: layer === 'fallback', layer, latency_ms: Math.round(performance.now() - t0), tokens,
})

export async function route(question, { pick, timeoutMs = 2200 } = {}) {
  const t0 = performance.now()
  const fallback = (reason, tokens) => result(catalog.fallback_id, 'fallback', 0, reason, t0, tokens)
  if (typeof question !== 'string' || !normalize(question)) return fallback('boş soru')
  if (question.length > MAX_LEN) return fallback('soru çok uzun')
  if (ATTACK.some((r) => r.test(normalize(question)))) return fallback('soru yerine talimat içeriyor')

  const hit = byKeyword(normalize(question).split(' '))
  if (hit) {
    const own = question.split(/[^\p{L}\p{N}]+/u) // gerekçede kullanıcının kendi kelimeleri görünsün
    const seen = hit.parts.map((p) => own.find((w) => normalize(w).startsWith(p)) ?? p)
    return result(hit.id, 'keyword', 0.9, `eşleşen: ${seen.join(' + ')}`, t0)
  }
  if (!pick) return fallback('eşleşen kural yok, model kapalı')

  const candidates = shortlist(question)
  try {
    const a = await withTimeout((signal) => pick({ question, candidates, signal }), timeoutMs)
    const chosen = candidates.find((c) => c.clip_id === a?.clip_id)
    if (!chosen) return fallback('model uygun klip bulamadı', a?.tokens)
    return result(chosen.clip_id, 'llm', a.confidence, `model ${candidates.length} aday içinden seçti`, t0, a.tokens)
  } catch (e) {
    return fallback(e.message === 'zaman aşımı' ? 'model zamanında cevap vermedi' : 'model hatası')
  }
}
