const $ = (id) => document.getElementById(id)
const catalog = fetch('catalog.json').then((r) => r.json())
const LAYER = { keyword: 'Anahtar kelime', llm: 'Model seçti', fallback: 'Yedek klip' }
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const total = { asked: 0, free: 0, tokens: 0 }
let clip

function play() {
  $('screen').querySelector('iframe')?.remove()
  const v = new URL(clip.source_url).searchParams.get('v')
  const f = document.createElement('iframe')
  f.src = `https://www.youtube.com/embed/${v}?start=${clip.start_s}&end=${clip.end_s}&autoplay=1&rel=0&playsinline=1`
  f.title = clip.title
  f.allow = 'autoplay; encrypted-media; fullscreen'
  f.referrerPolicy = 'strict-origin-when-cross-origin'
  $('screen').append(f)
}

function show(r) {
  $('title').textContent = clip.title
  $('why').textContent = `Neden bu klip? ${r.reason[0].toLocaleUpperCase('tr')}${r.reason.slice(1)}.`
  $('layer').textContent = LAYER[r.layer]
  $('ms').textContent = `${r.latency_ms} ms`
  const used = r.tokens.in + r.tokens.out
  $('tokens').textContent = used
  $('range').textContent = `${clock(clip.start_s)}–${clock(clip.end_s)} (${clip.end_s - clip.start_s} sn)`
  $('source').textContent = `${clip.video_title}, ${clip.channel} (${clip.license})`
  $('source').href = `${clip.source_url}&t=${clip.start_s}s`
  $('info').hidden = false
  total.asked++
  total.tokens += used
  if (!used) total.free++
  $('total').textContent = `${total.asked} soru, ${total.tokens} token. ${total.free} soru modele hiç gitmedi.`
}

async function ask() {
  const button = $('form').querySelector('.ask button')
  button.disabled = true
  $('screen').querySelector('iframe')?.remove()
  $('info').hidden = true
  $('screen').classList.add('busy')
  $('wait').textContent = 'Kesitlere bakılıyor'
  try {
    const [res, data] = await Promise.all([
      fetch('api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: $('q').value }), signal: AbortSignal.timeout(12000) }),
      catalog,
      new Promise((r) => setTimeout(r, 700)), // bekleme döngüsü göz kırpıp kaybolmasın
    ])
    if (!res.ok) throw new Error(res.status)
    const r = await res.json()
    clip = data.clips.find((c) => c.clip_id === r.clip_id)
    $('wait').textContent = ''
    show(r)
    play()
    $('screen').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  } catch {
    $('wait').textContent = 'Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.'
  } finally {
    $('screen').classList.remove('busy')
    button.disabled = false
  }
}

$('form').addEventListener('submit', (e) => { e.preventDefault(); ask() })
$('examples').addEventListener('click', (e) => { if (e.target.closest('button')) { $('q').value = e.target.textContent; ask() } })
$('again').addEventListener('click', play)
