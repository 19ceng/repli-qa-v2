// Form Koçu istemcisi. Hiçbir cevap üretmez: /api/route'un seçtiği katalog kaydını
// YouTube gömme oynatıcısında start_s–end_s aralığında oynatır. API anahtarı burada YOK.
const $ = (id) => document.getElementById(id);
const LAYER_TR = { keyword: "Anahtar kelime", llm: "LLM seçici", fallback: "Güvenli fallback" };
const MIN_WAIT_MS = 900; // bekleme döngüsü en az bir tur görünsün

function mmss(s) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

function embedUrl(clip) {
  const p = new URLSearchParams({ start: clip.start_s, end: clip.end_s, autoplay: "1", rel: "0", modestbranding: "1", playsinline: "1" });
  return `https://www.youtube.com/embed/${clip.youtube_id}?${p}`;
}

let stepTimer = null;
function startWait() {
  $("idle").hidden = true;
  $("result").hidden = true;
  // Önceki klip gizliyken sesli oynamaya devam etmesin; yavaş ağda yeni kartın altında da görünmesin.
  $("yt").src = "about:blank";
  $("wait").hidden = false;
  const items = [...document.querySelectorAll(".steps li")];
  let i = 0;
  items.forEach((li) => li.classList.remove("on", "done"));
  items[0].classList.add("on");
  stepTimer = setInterval(() => {
    items[i].classList.replace("on", "done");
    i = (i + 1) % items.length;
    if (i === 0) items.forEach((li) => li.classList.remove("done"));
    items[i].classList.add("on");
  }, 450);
}
function stopWait() {
  clearInterval(stepTimer);
  $("wait").hidden = true;
}

function show(out) {
  const c = out.clip;
  $("yt").src = embedUrl(c);
  const layer = $("layer");
  layer.textContent = LAYER_TR[out.layer] || out.layer;
  layer.className = `badge ${out.layer}`;
  $("latency").textContent = `karar: ${Math.round(out.latency_ms)} ms`;
  const cost = out.usage && out.usage.cost_usd ? out.usage.cost_usd : 0;
  $("cost").textContent = `maliyet: $${cost.toFixed(6)}`;
  $("range").textContent = `${mmss(c.start_s)}–${mmss(c.end_s)} (${c.end_s - c.start_s} sn)`;
  $("title").textContent = c.title;
  $("fallbackNote").hidden = !out.fallback;
  $("reason").textContent = out.reason;
  const src = $("src");
  src.href = `${c.source_url}&t=${c.start_s}s`;
  src.textContent = "YouTube'da orijinal video";
  $("channel").textContent = c.channel ? `· ${c.channel}` : "";
  $("transcript").textContent = c.transcript;
  $("raw").textContent = JSON.stringify(out, null, 2);
  $("result").hidden = false;
}

async function ask(q) {
  const btn = $("go");
  btn.disabled = true;
  startWait();
  const t0 = performance.now();
  try {
    const res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q }),
    });
    const out = await res.json();
    const wait = MIN_WAIT_MS - (performance.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    stopWait();
    if (!res.ok || !out.clip) throw new Error(out.error || `HTTP ${res.status}`);
    show(out);
  } catch (err) {
    stopWait();
    $("idle").hidden = false;
    $("idle").innerHTML = "";
    const p = document.createElement("p");
    p.textContent = `Bağlantı hatası: ${err.message}. Biraz sonra tekrar dene.`;
    $("idle").appendChild(p);
  } finally {
    btn.disabled = false;
  }
}

async function loadCatalog() {
  try {
    const cat = await (await fetch("catalog.json")).json();
    const ul = $("catalogList");
    cat.filter((c) => c.clip_id !== "FALLBACK_01").forEach((c) => {
      const li = document.createElement("li");
      li.textContent = c.title;
      ul.appendChild(li);
    });
  } catch { /* katalog listesi isteğe bağlı */ }
}

$("ask").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("q").value.trim();
  if (q) ask(q);
});
document.querySelectorAll(".chip").forEach((b) =>
  b.addEventListener("click", () => {
    $("q").value = b.dataset.q;
    ask(b.dataset.q);
  })
);
loadCatalog();
