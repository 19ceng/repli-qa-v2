// Ev Tamiri Acil Hattı · istemci
// Yalnızca /api/route'un döndürdüğü KATALOG kaydını oynatır: YouTube gömme oynatıcısı, start_s–end_s aralığı.
const $ = (id) => document.getElementById(id);
const scene = $("scene"), wrap = $("player-wrap");
let player = null, playerReady = false, pending = null, endTimer = null, revealTimer = null, waitingPlay = false;

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const LAYER = { triyaj: "netleştirme soruları", keyword: "anahtar kelime", llm: "LLM seçici", guard: "guard", fallback: "fallback", kullanıcı: "kullanıcı seçti" };

// --- YouTube IFrame API
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player("player", {
    width: "100%", height: "100%",
    host: "https://www.youtube-nocookie.com",
    playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
    events: {
      onReady: () => { playerReady = true; if (pending) play(pending); },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.PLAYING && waitingPlay) reveal();
        if (e.data === YT.PlayerState.ENDED) finished();
      },
    },
  });
};
// iframe_api app.js'ten önce yüklendiyse (önbellek) geri çağrı kaçmış olur: elle başlat
if (window.YT && window.YT.Player && window.YT.loaded) window.onYouTubeIframeAPIReady();

function play(clip) {
  if (!playerReady) { pending = clip; return; }
  pending = null;
  // Video arkada yüklenirken usta sahnesi önde kalır; oynamaya başlayınca kısa geçişle çekilir
  wrap.hidden = false;
  waitingPlay = true;
  $("scene-sub").textContent = "Video hazırlanıyor…";
  clearTimeout(revealTimer);
  revealTimer = setTimeout(reveal, 6000);  // oynatma olayı gelmezse yine de göster
  player.loadVideoById({ videoId: clip.video_id, startSeconds: clip.start_s, endSeconds: clip.end_s });
  // Bazı tarayıcılarda endSeconds sonrası ENDED gelmeyebilir: yedek zamanlayıcı
  clearInterval(endTimer);
  endTimer = setInterval(() => {
    const t = player.getCurrentTime ? player.getCurrentTime() : 0;
    if (t >= clip.end_s - 0.2) { player.pauseVideo(); finished(); }
  }, 400);
}

// Parça bitti: önceden çizilmiş kurulum animasyonu olan klipte ona geç, yoksa ustaya dön
let current = null;
function finished() {
  if (wrap.hidden) return;
  backToUsta();
  if (current && current.animation) openAnim();
}
function setMode(anim) {
  $("m-video").setAttribute("aria-pressed", String(!anim));
  $("m-anim").setAttribute("aria-pressed", String(anim));
}
function openAnim() {
  pending = null;
  if (player && player.pauseVideo) player.pauseVideo();
  backToUsta();
  scene.hidden = true;
  setMode(true);
  Kurulum.open(current);
}
$("m-anim").addEventListener("click", openAnim);
$("m-video").addEventListener("click", () => { backToUsta(); setMode(false); play(current); });

function reveal() {
  if (!waitingPlay) return;
  waitingPlay = false;
  clearTimeout(revealTimer);
  scene.classList.add("fade");
  setTimeout(() => { if (!waitingPlay && scene.classList.contains("fade")) { scene.hidden = true; scene.classList.remove("fade"); } }, 300);
}

function backToUsta(title = "Usta Somun hazır", sub = "Başka bir derdin varsa yaz.") {
  clearInterval(endTimer);
  clearTimeout(revealTimer);
  waitingPlay = false;
  scene.classList.remove("fade");
  wrap.hidden = true;
  scene.hidden = false;
  Kurulum.close();
  scene.classList.remove("busy");
  delete scene.dataset.state;
  $("triage").hidden = true;
  $("danger").hidden = true;
  if (typeof armIdle === "function") armIdle();
  $("scene-title").textContent = title;
  $("scene-sub").textContent = sub;
}

// --- soru
async function ask(text) {
  const q = text.trim();
  $("send").disabled = true;
  $("modebar").hidden = true;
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
  scene.classList.remove("busy");
  if (res.triage) { startTriage(res.triage, res.clip); return; }  // belirsiz: önce geri dönüş
  const dk = res.decision.layer === "guard" && /^Tehlikeli durum \((\w+)\)/.exec(res.decision.reason);
  if (dk) { showDanger(dk[1]); return; }
  // Konu dışı (guard ya da LLM kararı): ilgisiz video açmak yerine usta "alanım değil" der
  const ok = /^Konu dışı \((\w+)\)/.exec(res.decision.reason) || /^Modele özel (kurulum|tamir)/.exec(res.decision.reason);
  if (ok || res.clip.clip_id === "FALLBACK_KAPSAM_DISI" && !res.decision.fallback) {
    const [t, sub] = NOT_MINE[ok && ok[1]] || NOT_MINE.genel;
    setState("offtopic");
    $("scene-title").textContent = t;
    $("scene-sub").textContent = sub;
    await wait(3400);
    backToUsta(t, sub);
    return;
  }
  await react(res.decision, res.clip);
  // Saldırı / içerik ürettirme denemesi: reddet, video açma
  if (res.decision.layer === "guard" && /Talimat|üretme/.test(res.decision.reason)) {
    backToUsta("Olmaz öyle şey 💢", "Talimat değiştirme ya da içerik ürettirme yok. Evdeki arızayı yaz, sana doğru videoyu açayım.");
    return;
  }
  play(res.clip);
}

// --- Tehlike (gaz/yanık/çarpılma): video açılmaz, önceden yazılmış acil durum adımları gösterilir
const DANGER_SUB = { gaz: "Gaz kokusu acil durumdur.", elektrik: "Yanık, duman, çarpılma acil durumdur.",
  su: "Önce suyu ve elektriği kes.", co: "Karbonmonoksit kokusuzdur ve öldürür.", yapi: "Taşıyıcı hasar uzman işidir.",
  yangin: "Önce kendini kurtar." };
function showDanger(kind) {
  for (const ul of document.querySelectorAll(".danger-list")) ul.hidden = ul.dataset.kind !== kind;
  setState("offtopic");
  $("scene-title").textContent = "Dur, kendin uğraşma!";
  $("scene-sub").textContent = DANGER_SUB[kind] || "Bu acil bir durum.";
  $("danger").hidden = false;
  $("danger-ok").onclick = () => backToUsta();
}

// --- Triyaj: katalogdaki SABİT soru ağacı (oda -> belirti -> klip). LLM yok, metin üretilmez.
function startTriage(tree, fallbackClip) {
  setState("ask");
  $("scene-title").textContent = "Biraz daha anlat";
  $("scene-sub").textContent = "Usta not alıyor: sorunun yerini ve belirtisini seç.";
  const box = $("triage"), opts = $("tri-opts");
  const render = (node, parent) => {
    $("tri-q").textContent = node.question;
    opts.innerHTML = "";
    $("tri-back").hidden = !parent;
    $("tri-back").onclick = () => render(tree, null);
    for (const o of node.options) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = o.label;
      b.onclick = () => (o.options ? render(o, node) : pickTriage(o, parent ? node.label : ""));
      opts.append(b);
    }
  };
  $("tri-skip").onclick = () => { box.hidden = true; setState(null); play(fallbackClip); };
  // Nereden başlanacak: belirti çok anlamlıysa daraltılmış soru, oda belliyse o odanın sorusu, yoksa en baş
  const room = tree.start && tree.options.find((o) => o.label === tree.start);
  if (tree.narrow) render({ ...tree.narrow, label: room ? room.label : "Belirti" }, tree);
  else if (room) render(room, tree);
  else render(tree, null);
  box.hidden = false;
}

async function pickTriage(leaf, room) {
  $("triage").hidden = true;
  const clip = await (await fetch("api/route?clip=" + encodeURIComponent(leaf.clip_id))).json();
  const d = { clip_id: clip.clip_id, layer: "triyaj", fallback: false, confidence: 1, latency_ms: 0, cost_usd: 0,
              reason: `Netleştirme sorularında seçildi: ${room} → ${leaf.label}` };
  show(`${room} → ${leaf.label}`, d, clip, [], null);
  await react(d, clip);
  play(clip);
}

// --- Usta Somun durumları: hepsi önceden çizilmiş SVG/CSS; soru anında metin/ses üretilmez
const TOOL = { tesisat: "wrench", isitma: "wrench", elektrik: "pen", duvar: "roller", kapi: "screwdriver", "beyaz-esya": "toolbox" };
const REACT = {
  ok: ["Buldum!", "Doğru ustanın tam o parçasını açıyorum."],
  guard: ["Olmaz öyle şey 💢", "Talimat değiştirme ya da içerik ürettirme yok; ben yalnızca hazır parça seçerim."],
  offtopic: ["Bu benim işim değil ?!", "Ev tamiri dışı ya da belirsiz; kenardaki önerilere bak."],
};
const NOT_MINE = {
  yemek: ["Ben şef değilim, ustayım! 🍰", "Yemek tarifi veremem; musluk, kombi, priz gibi bir derdin varsa yaz."],
  spor: ["Ben maç yorumcusu değilim! ⚽", "Skor bilmem ama sızdıran musluğu bilirim. Evdeki arızayı yaz."],
  saglik: ["Ben doktor değilim! 🩺", "Sağlık için bir hekime danış. Evde bozuk bir şey varsa yaz, ona bakarım."],
  ders: ["Ödev benim alanım değil! 📚", "Ben ev tamircisiyim; evde bir arıza varsa yaz."],
  hava: ["Ben hava durumu sunucusu değilim! ☁️", "Ama çatı akıtıyorsa ona bakarım. Evdeki arızayı yaz."],
  kurulum: ["Bu iş modele göre değişir! 🪛", "Her dolabın, eşyanın montajı farklı. Kurulum kılavuzuna ya da üreticinin kendi videosuna bak; yanlış videoyla parça kırılır."],
  tamir: ["Bu iş modele göre değişir! 🔎", "Modelin elimdekiyle aynı görünmüyor. Kapak içindeki etikete bakıp modeli de yaz; şimdilik elimde Arçelik 7103 DY çamaşır makinesi ve RS 3121 robot süpürge var."],
  genel: ["Bu benim alanım değil ?!", "Ben yalnızca ev tamiri videosu seçerim; evdeki arızayı yaz."],
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function setState(s) { if (s) scene.dataset.state = s; else delete scene.dataset.state; }

async function react(d, clip) {
  let s = "ok";
  if (d.layer === "guard" && /Talimat|üretme/.test(d.reason)) s = "guard";
  else if (d.fallback) s = "offtopic";
  scene.dataset.tool = TOOL[clip.category] || "toolbox";
  if (!d.fallback) scene.dataset.cat = clip.category;  // sahne de soruya göre: kalorifer, pano, duvar...
  setState(s);
  $("scene-title").textContent = REACT[s][0];
  $("scene-sub").textContent = REACT[s][1];
  // Animasyon bitmeden video açılmasın: tepki tam oynar, sonra kısa bir nefes
  await wait(s === "ok" ? 2600 : 3400);
  setState(null);
  await wait(250);
}

// Boşta kalma: çay molası -> saate bakıp acele işareti -> uyuyakalma. Yazmaya başlayınca irkilir.
const IDLE = [[25000, "tea", "Çay molası", "Derdin yoksa usta çayını içiyor."],
              [50000, "watch", "Usta saatine bakıyor", "Hadi, ne bozuldu?"],
              [80000, "sleep", "Usta uyuyakaldı", "Yazmaya başlarsan uyanır."]];
let idleTimers = [];
const SLEEP_MS = 20000;  // uyuyakaldıktan 20 sn sonra kendiliğinden irkilip uyanır, döngü baştan
function armIdle() {
  idleTimers.forEach(clearTimeout);
  idleTimers = IDLE.map(([ms, st, t, sub]) => setTimeout(() => {
    if (scene.hidden || scene.classList.contains("busy")) return;
    setState(st); $("scene-title").textContent = t; $("scene-sub").textContent = sub;
  }, ms));
  idleTimers.push(setTimeout(() => { if (scene.dataset.state === "sleep") wake(); }, IDLE[2][0] + SLEEP_MS));
}

// Boşta iş döngüsü: her 12 sn'lik turda usta başka bir işe geçer (lavabo -> kalorifer -> pano -> duvar)
const CATS = ["tesisat", "isitma", "elektrik", "duvar"];
let catIdx = 0;
setInterval(() => {
  if (scene.hidden || scene.dataset.state || scene.classList.contains("busy")) return;
  catIdx = (catIdx + 1) % CATS.length;
  scene.dataset.cat = CATS[catIdx];
  scene.dataset.tool = TOOL[CATS[catIdx]];
}, 12000);
function wake() {
  const st = scene.dataset.state;
  if (st === "tea" || st === "watch" || st === "sleep") {
    setState("startle");
    $("scene-title").textContent = "Usta Somun uyandı";
    $("scene-sub").textContent = "Dinliyorum, derdini yaz.";
    setTimeout(() => { if (scene.dataset.state === "startle") setState(null); }, 600);
  }
  armIdle();
}
// Açılışta usta el sallayarak karşılar
setState("wave");
$("scene-title").textContent = "Merhaba, ben Usta Somun!";
setTimeout(() => { if (scene.dataset.state === "wave") { setState(null); $("scene-title").textContent = "Usta Somun hazır"; } }, 2600);

$("q").addEventListener("input", wake);
$("q").addEventListener("focus", wake);
armIdle();

function show(q, d, clip, alts, rtt) {
  current = clip;
  $("modebar").hidden = !clip.animation;
  setMode(false);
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
  $("c-tx-h").textContent = { ekran: "Videodaki ekran yazıları", gozlem: "Parçada görünen (altyazı yok, elle yazıldı)" }[clip.transcript_source] || "Parçada söylenen (altyazıdan)";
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
