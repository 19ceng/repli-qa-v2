// Arayüz: soru → bekleme döngüsü → seçilen parça tam aralığında oynar.
// Aşama 1 tarayıcıda (web/router.js); eşik altındaki sorular /api/select'e (Vercel) gider.
// Oynatılan her şey router.resolve() ile catalog.json kaydından okunur; bekleme döngüsü dahil hepsi YouTube kesiti.
import { createRouter, hex2 } from "./router.js";

const $ = (id) => document.getElementById(id);
const MIN_WAIT_MS = 1100;   // bekleme döngüsü görünsün diye (gecikme ölçümüne dahil değil)
const API_TIMEOUT_MS = 6000;
const LAYER_TR = { guard: "guard (güvenlik)", frame: "çerçeve analizi", keyword: "anahtar kelime", llm: "LLM seçici", fallback: "fallback" };

const catalog = await (await fetch("catalog.json")).json();
const router = createRouter(catalog);
$("clipCount").textContent = catalog.clips.length - 1;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Bekleme döngüsü: kaynak videonun kısa bir kesiti, sessiz ve tekrar eden (YouTube IFrame API).
const W = catalog.wait_loop;
let loopPlayer = null;
window.onYouTubeIframeAPIReady = () => {
  loopPlayer = new YT.Player("loopPlayer", {
    videoId: W.video_id, host: "https://www.youtube-nocookie.com",
    playerVars: { autoplay: 1, mute: 1, controls: 0, start: W.start_s, end: W.end_s, playsinline: 1, rel: 0, disablekb: 1, modestbranding: 1, cc_load_policy: 0, iv_load_policy: 3 },
    events: {
      onReady: (e) => { e.target.mute(); e.target.unloadModule?.("captions"); e.target.playVideo(); },
      onStateChange: (e) => { if (e.data === YT.PlayerState.ENDED) e.target.seekTo(W.start_s, true); },
    },
  });
};
const api = document.createElement("script");
api.src = "https://www.youtube.com/iframe_api";
document.head.append(api);

function show(mode) {  // "idle" | "waiting" | "result"
  $("loop").classList.toggle("hidden", mode === "result");
  $("result").classList.toggle("hidden", mode !== "result");
  $("idleMsg").classList.toggle("hidden", mode !== "idle");
  $("waitMsg").classList.toggle("hidden", mode !== "waiting");
  try {
    if (mode === "result") loopPlayer?.pauseVideo();
    else { loopPlayer?.seekTo(W.start_s, true); loopPlayer?.playVideo(); }
  } catch { /* oynatıcı henüz hazır değil */ }
}

async function askServer(query) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), API_TIMEOUT_MS);
  try {
    const r = await fetch("api/select", {
      method: "POST", signal: ctrl.signal,
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return { out: await r.json(), model: r.headers.get("X-Selector-Model") };
  } finally {
    clearTimeout(timer);
  }
}

async function decide(query) {
  const t0 = performance.now();
  const local = router.decide(query);
  if (!local.needsLLM) return { out: local.out, frame: local.frame, e2e: performance.now() - t0 };
  try {
    const { out, model } = await askServer(query);
    router.resolve(out);  // katalog dışıysa istisna → aşağıda yerel fallback
    return { out, frame: local.frame, e2e: performance.now() - t0, model };
  } catch (e) {
    const out = { ...local.out, reason: `${local.out.reason} (LLM katmanına ulaşılamadı: ${e.message})`.slice(0, 200) };
    return { out, frame: local.frame, e2e: performance.now() - t0 };
  }
}

function renderPlayer(clip) {
  const src = `https://www.youtube-nocookie.com/embed/${clip.video_id}?start=${clip.start_s}&end=${clip.end_s}`
    + "&autoplay=1&rel=0&modestbranding=1&playsinline=1";
  $("player").innerHTML = `<iframe src="${src}" title="${esc(clip.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
}

function renderFrame(found) {
  const box = $("frameBox");
  if (!found?.frame) { box.classList.add("hidden"); return; }
  const f = found.frame;
  const cls = (i) => (i === 0 ? "addr" : i === 1 ? "fc" : i >= f.length - 2 ? `crc ${found.crc_ok ? "ok" : "bad"}` : "data");
  box.innerHTML = f.map((b, i) => `<span class="byte ${cls(i)}">${hex2(b)}</span>`).join("")
    + `<span class="frame-legend"><b class="addr">adres</b> · <b class="fc">fonksiyon</b> · veri · <b class="crc-l">CRC (${found.crc_ok ? "doğru" : "hatalı"})</b></span>`;
  box.classList.remove("hidden");
}

function render({ out, frame, e2e, model }) {
  const clip = router.resolve(out);
  renderPlayer(clip);
  $("clipTitle").textContent = clip.title;
  $("clipSrc").innerHTML = `Kaynak: <a href="${esc(clip.source_url)}" target="_blank" rel="noopener">${esc(clip.video_title)}</a> · ${esc(clip.channel)} · `
    + `<span class="range">${mmss(clip.start_s)}–${mmss(clip.end_s)} (${clip.end_s - clip.start_s} sn)</span>`;
  const badges = [
    `<span class="badge layer-${out.layer}">katman: ${LAYER_TR[out.layer] || out.layer}</span>`,
    `<span class="badge">karar: ${out.latency_ms} ms</span>`,
    `<span class="badge">uçtan uca: ${Math.round(e2e)} ms</span>`,
    `<span class="badge">güven: ${out.confidence}</span>`,
  ];
  if (out.tokens) badges.push(`<span class="badge">${out.tokens} token · $${out.cost_usd.toFixed(6)}${model ? ` · ${esc(model)}` : ""}</span>`);
  $("badges").innerHTML = badges.join("");
  $("why").textContent = out.reason;
  renderFrame(frame);
  $("summary").textContent = clip.summary_tr;
  $("transcript").textContent = clip.transcript;
  show("result");
}

async function ask(query) {
  $("askBtn").disabled = true;
  $("player").innerHTML = "";
  show("waiting");
  const t0 = performance.now();
  const decision = await decide(query);
  await sleep(Math.max(0, MIN_WAIT_MS - (performance.now() - t0)));
  render(decision);
  $("askBtn").disabled = false;
}

$("askForm").addEventListener("submit", (e) => {
  e.preventDefault();
  ask($("q").value);
});
for (const b of $("chips").querySelectorAll("button")) {
  b.addEventListener("click", () => {
    $("q").value = b.textContent;
    ask(b.textContent);
  });
}

$("catalogList").innerHTML = catalog.clips.map((c) => `<li><b>${esc(c.title)}</b><br><small>${esc(c.clip_id)} · `
  + `<a href="${esc(c.source_url)}" target="_blank" rel="noopener">${esc(c.channel)}</a> · ${mmss(c.start_s)}–${mmss(c.end_s)}</small></li>`).join("");
show("idle");
