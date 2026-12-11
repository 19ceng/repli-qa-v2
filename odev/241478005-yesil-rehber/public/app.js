import { selectClip } from './catalog-selection.js';
import { categories, examples } from './examples.js';
import { mountPlayer } from './player.js';

const byId = (id) => document.getElementById(id);
const form = byId('question-form');
const question = byId('question');
const submit = form.querySelector('button[type="submit"]');
const resultPanel = byId('result');
const waiting = byId('waiting');
const requestError = byId('request-error');
const playbackError = byId('playback-error');
const clipTitle = byId('clip-title');
const source = byId('source');
const filters = byId('example-filters');
const exampleList = byId('example-list');
const expandExamples = byId('expand-examples');
const locale = new Intl.NumberFormat('tr-TR');
const reasons = new Map(Object.entries({
  keyword_match: 'Sorudaki bakım terimleri bu kliple eşleşti.',
  llm_match: 'Katalogdaki adaylar arasında soruya en uygun bölüm seçildi.',
  invalid_input: 'Bir bitki veya bakım konusu belirterek tekrar sorabilirsiniz.',
  unsafe_input: 'Bakım sorusuna uygun bir seçim yapılamadı.',
  no_match: 'Katalogda bu soruya uygun bir bölüm bulunamadı.',
  low_confidence: 'Uygun klip yeterli güvenle belirlenemedi.',
  timeout: 'Seçim süresinde tamamlanamadı.',
  invalid_decision: 'Katalogdaki bir klip doğrulanamadı.',
  provider_error: 'Klip seçme hizmetine şu anda ulaşılamıyor.',
}));
const layers = new Map([['keyword', 'Anahtar kelime'], ['llm', 'Gemini Flash'], ['fallback', 'Fallback']]);

let destroyPlayer;
let busy = false;
let library;

async function loadLibrary() {
  if (library) return library;
  const responses = await Promise.all(['/catalog.json', '/credits.json'].map((path) => fetch(path)));
  if (responses.some((response) => !response.ok)) throw new Error('Katalog yüklenemedi.');
  library = await Promise.all(responses.map((response) => response.json()));
  return library;
}

const previewCount = 4;
let category = 'all';
let expanded = false;
byId('example-count').textContent = `Katalogda ${examples.length} bitki bakım videosu`;

function renderExamples() {
  const all = category === 'all';
  const visible = all
    ? (expanded ? examples : examples.slice(0, previewCount))
    : examples.filter((item) => item.category === category);
  exampleList.replaceChildren(...visible.map(({ question: text }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.question = text;
    button.textContent = text;
    return button;
  }));
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  }
  expandExamples.hidden = !all;
  expandExamples.textContent = expanded ? 'Daha az soru göster' : `${examples.length} sorunun tümünü göster`;
  expandExamples.setAttribute('aria-expanded', String(expanded));
}

for (const [id, label] of Object.entries({ all: 'Tümü', ...categories })) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.category = id;
  button.textContent = label;
  button.setAttribute('aria-controls', exampleList.id);
  button.addEventListener('click', () => {
    category = id;
    expanded = id === 'all';
    renderExamples();
  });
  filters.append(button);
}

expandExamples.addEventListener('click', () => {
  expanded = !expanded;
  renderExamples();
});

exampleList.addEventListener('click', (event) => {
  const example = event.target.closest('[data-question]');
  if (!example || busy) return;
  question.value = example.dataset.question;
  form.requestSubmit();
  waiting.scrollIntoView({ block: 'nearest' });
});

renderExamples();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  submit.disabled = true;
  waiting.hidden = false;
  form.setAttribute('aria-busy', 'true');
  requestError.hidden = true;
  playbackError.hidden = true;
  resultPanel.hidden = true;
  destroyPlayer?.();
  destroyPlayer = undefined;

  try {
    const [[clips, credits], response] = await Promise.all([loadLibrary(), fetch('/api/decision', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: question.value }), signal: AbortSignal.timeout(10000),
    })]);
    if (!response.ok) throw new Error('Karar alınamadı.');
    const decision = await response.json();
    const clip = selectClip(decision, clips);
    if (!clip) throw new Error('Katalogda fallback kaydı yok.');
    const rejected = clip.clip_id !== decision.clip_id;
    clipTitle.textContent = clip.title;
    const credit = credits[clip.clip_id];
    source.href = credit?.source ?? clip.source_url;
    byId('credit').hidden = !credit;
    if (credit) {
      byId('credit-author').textContent = `${credit.author} ·`;
      byId('credit-license').textContent = credit.license;
      byId('credit-license').href = credit.licenseUrl;
    }
    byId('reason').textContent = reasons.get(rejected ? 'invalid_decision' : decision.reason) ?? 'Katalog klibi seçildi.';
    byId('layer').textContent = layers.get(rejected ? 'fallback' : decision.layer) ?? '—';
    byId('latency').textContent = Number.isFinite(decision.latency_ms) ? `${locale.format(decision.latency_ms)} ms` : '—';
    byId('fallback').textContent = clip.clip_id === 'fallback' ? 'Evet' : 'Hayır';
    resultPanel.hidden = false;
    destroyPlayer = mountPlayer(byId('player'), clip, () => {
      playbackError.textContent = 'Video oynatılamadı. Orijinal kaynak bağlantısını açabilir veya tekrar deneyebilirsiniz.';
      playbackError.hidden = false;
    });
  } catch {
    resultPanel.hidden = true;
    requestError.textContent = 'Katalog veya karar hizmeti yüklenemedi. Lütfen tekrar deneyin.';
    requestError.hidden = false;
  } finally {
    busy = false;
    submit.disabled = false;
    waiting.hidden = true;
    form.removeAttribute('aria-busy');
    if (!resultPanel.hidden) {
      resultPanel.scrollIntoView({ block: 'start' });
      clipTitle.focus({ preventScroll: true });
    } else {
      requestError.scrollIntoView({ block: 'nearest' });
    }
  }
});
