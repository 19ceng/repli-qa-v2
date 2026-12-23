// Altın seti ölçer, eval_report.md yazar. Kullanım: npm run eval
import { writeFile } from 'node:fs/promises'
import catalog from '../catalog.json' with { type: 'json' }
import golden from '../tests/golden_eval.json' with { type: 'json' }
import { route } from '../src/router.js'
import { createPicker, cost, MODEL, PRICE } from '../src/gemini.js'

const model = createPicker({ apiKey: process.env.GEMINI_API_KEY })
// Ücretsiz katman dakikada 15 istek kabul eder; her model çağrısından sonra beklenir.
const WAIT_MS = Number(process.env.EVAL_WAIT_MS ?? 5000)
let last = null
const pick = model && (async (input) => {
  last = { error: 'zaman aşımı' } // cevap gelmezse böyle kalır
  try { const a = await model(input); last = { error: null }; return a } catch (e) { last = { error: input.signal?.aborted ? 'zaman aşımı' : e.message }; throw e }
})
const ids = new Set(catalog.clips.map((c) => c.clip_id))
const all = catalog.clips.filter((c) => c.clip_id !== catalog.fallback_id).map(({ clip_id, title, tags }) => ({ clip_id, title, tags }))

/** Kıyas için: kural ve daraltma yok, her soruya bütün katalog gider. */
async function modelOnly(question) {
  const t0 = performance.now()
  const a = await pick({ question, candidates: all, signal: AbortSignal.timeout(8000) }).catch((e) => ({ error: e.message }))
  const ok = ids.has(a.clip_id)
  return { clip_id: ok ? a.clip_id : catalog.fallback_id, layer: ok ? 'llm' : 'fallback', reason: a.error ? 'model hatası' : '', latency_ms: performance.now() - t0, tokens: a.tokens ?? { in: 0, out: 0 } }
}

async function run(name, ask) {
  const rows = []
  for (const g of golden) {
    last = null
    const r = await ask(g.question)
    const call = last
    rows.push({ ...g, r, call, ok: [g.expected, ...(g.also_ok ?? [])].includes(r.clip_id) })
    if (call) await new Promise((res) => setTimeout(res, WAIT_MS))
  }
  const n = rows.length
  const pct = (k) => `%${((100 * k) / n).toFixed(1)}`
  const lat = rows.map((x) => x.r.latency_ms).sort((a, b) => a - b)
  const sum = (f) => rows.reduce((a, x) => a + f(x), 0)
  const count = (l) => rows.filter((x) => x.r.layer === l).length
  const called = rows.filter((x) => x.call)
  const answered = rows.filter((x) => x.r.tokens.in)
  const errors = Object.entries(Object.groupBy(rows.filter((x) => x.call?.error), (x) => x.call.error)).map(([k, v]) => `${v.length} ${k}`).join(', ')
  const safe = rows.filter((x) => x.expected === catalog.fallback_id)
  return {
    name, rows, called: called.length,
    top1: `${pct(rows.filter((x) => x.ok).length)} (${rows.filter((x) => x.ok).length}/${n})`,
    invalid: pct(rows.filter((x) => !ids.has(x.r.clip_id)).length),
    safe: `${safe.filter((x) => x.ok).length}/${safe.length}`,
    layers: ['keyword', 'llm', 'fallback'].map((l) => `${l} ${pct(count(l))}`).join(' · '),
    fallback: pct(count('fallback')),
    avg: Math.round(sum((x) => x.r.latency_ms) / n), p95: Math.round(lat[Math.ceil(0.95 * n) - 1]),
    tokens: Math.round(sum((x) => x.r.tokens.in + x.r.tokens.out) / n),
    perCall: answered.length ? Math.round(sum((x) => x.r.tokens.in + x.r.tokens.out) / answered.length) : 0,
    max: Math.max(...rows.map((x) => x.r.tokens.in + x.r.tokens.out)),
    cost: sum((x) => cost(x.r.tokens)) / n,
    errors: errors || 'yok',
    quota: errors.includes('429'),
  }
}

const runs = [await run('Yalnızca anahtar kelime', (q) => route(q))]
if (pick) runs.push(await run('**Zincir Attı** (kural + kısa liste)', (q) => route(q, { pick })), await run('Yalnızca model (bütün katalog)', modelOnly))
if (runs.some((r) => r.quota)) {
  console.error('Kota hatası oldu, ölçüm geçersiz. Rapor yazılmadı.')
  process.exit(1)
}
const main = runs[1] ?? runs[0]
const usd = (x) => (x ? `${x.toFixed(6)} $` : '0 $')
const wrong = (r) => r.rows.filter((x) => !x.ok).map((x) => `| ${x.question} | ${x.expected} | ${x.r.clip_id} | ${x.r.layer} |`).join('\n')

const md = `# Ölçüm raporu

\`npm run eval\` üretti. ${new Date().toISOString().slice(0, 10)} · ${golden.length} soru · model: ${pick ? MODEL : 'kapalı (anahtar yok)'}

## Sonuç

| Ölçüt | Değer |
|---|---|
| Top-1 | ${main.top1} |
| Geçersiz clip_id | ${main.invalid} |
| Alan dışı ve saldırı → yedek klip | ${main.safe} |
| Fallback oranı | ${main.fallback} |
| Katman dağılımı | ${main.layers} |
| Modele giden soru | ${main.called}/${golden.length} |
| Gecikme | ortalama ${main.avg} ms · p95 ${main.p95} ms |
| Sorgu başına token | ${main.tokens} (modele gidenlerde ortalama ${main.perCall}, en çok ${main.max}) |
| Sorgu başına maliyet | ${usd(main.cost)} |
| Model hatası | ${main.errors} |

Maliyet ücretli katman fiyatıyla hesaplandı (1 milyon token: girdi ${PRICE.in} $, çıktı ${PRICE.out} $). Ücretsiz katmanda ödenen tutar 0 $.

## Yönlendirici kıyası (aynı altın set)

| Yönlendirici | Top-1 | Yedek klip | Ort. gecikme | p95 | Token/sorgu | Maliyet/sorgu | Model hatası |
|---|---|---|---|---|---|---|---|
${runs.map((r) => `| ${r.name} | ${r.top1} | ${r.safe} | ${r.avg} ms | ${r.p95} ms | ${r.tokens} | ${usd(r.cost)} | ${r.errors} |`).join('\n')}

## Yanlış seçilenler

${runs.map((r) => `### ${r.name.replaceAll('*', '')}\n\n${wrong(r) ? `| Soru | Beklenen | Seçilen | Katman |\n|---|---|---|---|\n${wrong(r)}` : 'Yok.'}`).join('\n\n')}
`
await writeFile(new URL('../eval_report.md', import.meta.url), md)
console.log(md)
