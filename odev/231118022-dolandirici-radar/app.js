const form = document.querySelector("#qform");
const input = document.querySelector("#qinput");
const providerSelect = document.querySelector("#provider");
const waitEl = document.querySelector("#waiting");
const waitTextEl = document.querySelector("#waiting-text");
const resultEl = document.querySelector("#result");
const errorEl = document.querySelector("#error");

let catalogIndex = null;
let waitingTimer = null;

const WAITING_STEPS = [
  "Aşama 1: anahtar kelime / saldırı kontrolü…",
  "Aşama 2: LLM seçici katalogdan klip seçiyor…",
  "Seçilen klibin tam aralığı hazırlanıyor…",
];

async function loadCatalog() {
  const res = await fetch("./catalog.json");
  const data = await res.json();
  catalogIndex = Object.fromEntries(data.clips.map((c) => [c.clip_id, c]));
}

function extractYouTubeId(url) {
  const watch = url.match(/[?&]v=([^&]+)/);
  if (watch) return watch[1];
  const shorts = url.match(/\/shorts\/([^?&]+)/);
  if (shorts) return shorts[1];
  return "";
}

function showWaiting() {
  errorEl.hidden = true;
  resultEl.hidden = true;
  waitEl.hidden = false;
  let step = 0;
  waitTextEl.textContent = WAITING_STEPS[0];
  waitingTimer = setInterval(() => {
    step = (step + 1) % WAITING_STEPS.length;
    waitTextEl.textContent = WAITING_STEPS[step];
  }, 500);
}

function stopWaiting() {
  clearInterval(waitingTimer);
  waitEl.hidden = true;
}

function renderResult(data, clientLatencyMs) {
  const clip = catalogIndex[data.clip_id];
  if (!clip) {
    renderError(`Sunucu katalogda olmayan bir clip_id döndürdü: ${data.clip_id}`);
    return;
  }
  const videoId = extractYouTubeId(clip.source_url);
  const player = document.querySelector("#player");
  player.src = `https://www.youtube.com/embed/${videoId}?start=${clip.start_s}&end=${clip.end_s}&autoplay=1&rel=0`;

  document.querySelector("#r-title").textContent = clip.title;
  document.querySelector("#r-source").innerHTML =
    `Kaynak: <a href="${clip.source_url}" target="_blank" rel="noopener">${clip.source_url}</a> ` +
    `(${clip.start_s}s–${clip.end_s}s)`;
  document.querySelector("#r-reason").textContent = `Neden bu klip? ${data.reason ?? "-"}`;

  const layerLabel = data.fallback ? `${data.layer} (fallback)` : data.layer;
  document.querySelector("#r-meta").textContent =
    `Katman: ${layerLabel} · Sunucu gecikmesi: ${Number(data.latency_ms ?? 0).toFixed(1)} ms · ` +
    `Toplam (ağ dahil): ${clientLatencyMs.toFixed(0)} ms · Sağlayıcı: ${data.provider ?? "-"}`;

  resultEl.hidden = false;
}

function renderError(message) {
  errorEl.hidden = false;
  document.querySelector("#error-text").textContent = message;
}

async function ask(query) {
  showWaiting();
  const t0 = performance.now();
  try {
    const res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, provider: providerSelect.value }),
    });
    const data = await res.json();
    stopWaiting();
    renderResult(data, performance.now() - t0);
  } catch (err) {
    stopWaiting();
    renderError(err.message ?? String(err));
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const query = input.value.trim();
  if (!query) return;
  ask(query);
});

document.querySelectorAll(".chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    input.value = btn.dataset.q;
    ask(btn.dataset.q);
  });
});

loadCatalog().catch((err) => renderError(`Katalog yüklenemedi: ${err.message}`));
