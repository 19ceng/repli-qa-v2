// Ev Tamiri Acil Hattı · istemci
// Yalnızca /api/route'un döndürdüğü KATALOG kaydını oynatır: YouTube gömme oynatıcısı, start_s–end_s aralığı.
const $ = (id) => document.getElementById(id);
const scene = $("scene"), wrap = $("player-wrap");
let player = null, playerReady = false, pending = null, endTimer = null;

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const LAYER = { keyword: "anahtar kelime", llm: "LLM seçici", guard: "guard", fallback: "fallback", kullanıcı: "kullanıcı seçti" };

// --- YouTube IFrame API
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player("player", {
    width: "100%", height: "100%",
    host: "https://www.youtube-nocookie.com",
    playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
    events: {
      onReady: () => { playerReady = true; if (pending) play(pending); },
      onStateChange: (e) => { if (e.data === YT.PlayerState.ENDED) backToUsta(); },
    },
  });
};

function play(clip) {
  if (!playerReady) { pending = clip; return; }
  pending = null;
  scene.hidden = true;
  wrap.hidden = false;
  player.loadVideoById({ videoId: clip.video_id, startSeconds: clip.start_s, endSeconds: clip.end_s });
  // Bazı tarayıcılarda endSeconds sonrası ENDED gelmeyebilir: yedek zamanlayıcı
  clearInterval(endTimer);
  endTimer = setInterval(() => {
    const t = player.getCurrentTime ? player.getCurrentTime() : 0;
    if (t >= clip.end_s - 0.2) { player.pauseVideo(); backToUsta(); }
  }, 400);
}

function backToUsta(title = "Usta Somun hazır", sub = "Başka bir derdin varsa yaz.") {
  clearInterval(endTimer);
  wrap.hidden = true;
  scene.hidden = false;
  scene.classList.remove("busy");
  $("scene-title").textContent = title;
  $("scene-sub").textContent = sub;
}

// --- soru
async function ask(text) {
  const q = text.trim();
  $("send").disabled = true;
  if (player && player.pauseVideo) player.pauseVideo();
  backToUsta("Usta karar veriyor", "Katalogdaki parçalar arasından seçiyor…");
  scene.classList.add("busy");
  const t0 = performance.now();
  let res;
  try {
    const r = await fetch("api/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q }) });
    res = await r.json();
  } catch (e) {
    backToUsta("Bağlantı kurulamadı", "Sunucuya ulaşılamadı; biraz sonra tekrar dene.");
    $("send").disabled = false;
    return;
  }
  const rtt = performance.now() - t0;
  $("send").disabled = false;
  show(q, res.decision, res.clip, res.alternatives || [], rtt);
  play(res.clip);
}

function show(q, d, clip, alts, rtt) {
  $("card-empty").hidden = true;
  $("card").hidden = false;
  $("c-title").textContent = clip.title;
  $("c-cat").textContent = clip.category + (d.fallback ? " · fallback" : "");
  $("c-layer").textContent = "katman: " + (LAYER[d.layer] || d.layer);
  $("c-layer").dataset.layer = d.layer;
  $("c-id").textContent = d.clip_id;
  $("c-conf").textContent = d.confidence.toFixed(2);
  $("c-lat").textContent = d.latency_ms < 10 ? d.latency_ms.toFixed(2) + " ms" : Math.round(d.latency_ms) + " ms";
  $("c-rtt").textContent = rtt == null ? "—" : Math.round(rtt) + " ms";
  $("c-cost").textContent = "$" + (d.cost_usd || 0).toFixed(d.cost_usd ? 6 : 2);
  $("c-reason").textContent = d.reason;
  const src = $("c-src");
  src.href = `${clip.source_url}&t=${clip.start_s}s`;
  src.textContent = `${clip.channel} — ${clip.video_title}`;
  $("c-range").textContent = `aralık ${fmt(clip.start_s)}–${fmt(clip.end_s)} (${clip.end_s - clip.start_s} sn)`;
  $("c-tx").textContent = clip.transcript;

  const list = $("alts-list");
  list.innerHTML = "";
  $("alts").hidden = !alts.length;
  for (const a of alts) {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `${a.title}<small>${a.clip_id} · ${a.category}</small>`;
    b.onclick = () => {
      const chosen = { ...d, clip_id: a.clip_id, layer: "kullanıcı", fallback: false, confidence: 1, latency_ms: 0, cost_usd: 0,
                       reason: "Önerilerden kullanıcı seçti (katalog kaydı)." };
      show(q, chosen, a, [], null);
      play(a);
    };
    list.append(b);
  }

  const li = document.createElement("li");
  li.innerHTML = `<code></code> → ${d.clip_id} <span class="mono">(${LAYER[d.layer] || d.layer})</span>`;
  li.querySelector("code").textContent = q || "(boş)";
  $("history").prepend(li);
}

$("ask").addEventListener("submit", (e) => { e.preventDefault(); ask($("q").value); });
for (const b of document.querySelectorAll("#chips button")) {
  b.addEventListener("click", () => { $("q").value = b.dataset.q; ask(b.dataset.q); });
}

fetch("api/route").then((r) => r.json()).then((h) => {
  $("mode").textContent = h.llm ? `LLM: ${h.model}` : "LLM kapalı · guard + anahtar kelime";
  $("mode").classList.toggle("on", !!h.llm);
  $("scene-sub").textContent = `Derdini aşağıya yaz; usta kataloğundaki ${h.clips} parçadan doğru olanı açacak.`;
}).catch(() => { $("mode").textContent = "sunucu yok"; });
