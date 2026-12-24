const $ = (id) => document.getElementById(id);
const ORNEKLER = [
  "Kulaklıktan sesim geç geliyor",
  "Kick ile bas birbirine giriyor",
  "Odam çok yankılı",
  "Phantom power dinamik mikrofonu bozar mı?",
];
const KATMAN = {
  keyword: "keyword · anahtar kelime (LLM çağrılmadı)",
  llm: "llm · model katalogdan seçti",
  fallback: "fallback · yedek klip",
  liste: "Listeden elle seçildi",
};

const katalogIstegi = fetch("/api/catalog").then((r) => {
  if (!r.ok) throw new Error();
  return r.json();
});
katalogIstegi.then(listele, () => hataGoster("Katalog yüklenemedi. Sayfayı yenileyin."));

// YouTube IFrame API bir kez yüklenir, tek oynatıcı yeniden kullanılır.
let oynatici;
const youtube = new Promise((tamam, olmadi) => {
  window.onYouTubeIframeAPIReady = tamam;
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  s.onerror = olmadi;
  document.head.append(s);
});
youtube.catch(() => {});

let aktif = null;
let beklemeSayaci;

async function oynat(klip) {
  aktif = klip;
  bekle("Klip yükleniyor");
  try {
    await youtube;
  } catch {
    return bekle("Video açılamadı. Kaynak bağlantısını kullanın.", true);
  }
  const aralik = { videoId: klip.video_id, startSeconds: klip.start_s, endSeconds: klip.end_s };
  if (oynatici?.loadVideoById) return oynatici.loadVideoById(aralik);
  oynatici = new YT.Player("oynatici", {
    videoId: klip.video_id,
    playerVars: { start: klip.start_s, end: klip.end_s, autoplay: 1, playsinline: 1, rel: 0 },
    events: {
      onStateChange: ({ data }) => {
        if (data === YT.PlayerState.PLAYING) {
          beklemeyiKapat();
          seridiCiz(oynatici.getDuration());
        }
      },
      onAutoplayBlocked: beklemeyiKapat,
      onError: () => bekle("Bu video burada oynatılamıyor. Kaynak bağlantısını kullanın.", true),
    },
  });
}

function bekle(metin, kalici = false) {
  $("bekleme").hidden = false;
  $("bekleme-metni").textContent = metin;
  clearTimeout(beklemeSayaci);
  // Otomatik oynatma sessizce engellenirse kullanıcı oynat düğmesine ulaşabilsin.
  if (!kalici) beklemeSayaci = setTimeout(beklemeyiKapat, 8000);
}
function beklemeyiKapat() {
  clearTimeout(beklemeSayaci);
  $("bekleme").hidden = true;
}

const dk = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function seridiCiz(toplam) {
  if (!toplam || !aktif) return;
  $("dilim").style.left = `${(aktif.start_s / toplam) * 100}%`;
  $("dilim").style.width = `${((aktif.end_s - aktif.start_s) / toplam) * 100}%`;
  $("aralik").textContent = `${dk(toplam)} uzunluğundaki videonun ${dk(aktif.start_s)}–${dk(aktif.end_s)} aralığı (${aktif.end_s - aktif.start_s} sn)`;
}

function goster(klip, karar) {
  $("sonuc").hidden = false;
  $("bilgi").hidden = false;
  $("yedek-uyari").hidden = !karar.fallback;
  $("baslik").textContent = klip.title;
  $("dilim").style.width = "0";
  $("aralik").textContent = `${dk(klip.start_s)}–${dk(klip.end_s)} (${klip.end_s - klip.start_s} sn)`;
  $("neden").textContent = karar.reason;
  $("katman").textContent = KATMAN[karar.layer];
  $("sure").textContent = karar.latency_ms === undefined ? "–" : `${karar.latency_ms} ms`;
  $("kaynak").href = klip.source_url;
  $("kaynak").textContent = `${klip.video_title} (${klip.channel})`;
  oynat(klip);
}

function hataGoster(metin) {
  $("sonuc").hidden = true;
  $("hata").hidden = false;
  $("hata").textContent = metin;
}

async function sor(query) {
  $("gonder").disabled = true;
  $("hata").hidden = true;
  $("sonuc").hidden = false;
  $("bilgi").hidden = true;
  oynatici?.pauseVideo?.();
  bekle("Katalogda aranıyor", true);
  try {
    const [katalog, yanit] = await Promise.all([
      katalogIstegi,
      fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query }) }),
    ]);
    if (!yanit.ok) throw new Error();
    const karar = await yanit.json();
    const klip = katalog.clips.find((c) => c.clip_id === karar.clip_id);
    if (!klip) throw new Error();
    goster(klip, karar);
  } catch {
    hataGoster("Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.");
  } finally {
    $("gonder").disabled = false;
  }
}

function listele({ clips, fallback_id }) {
  for (const c of clips) {
    if (c.clip_id === fallback_id) continue;
    const b = document.createElement("button");
    b.type = "button";
    const s = document.createElement("span");
    s.textContent = `${c.end_s - c.start_s} sn`;
    b.append(c.title, s);
    b.onclick = () => {
      goster(c, { layer: "liste", reason: "Klibi listeden sen seçtin", fallback: false });
      $("sonuc").scrollIntoView({ block: "start" });
    };
    const li = document.createElement("li");
    li.append(b);
    $("liste").append(li);
  }
}

$("form").onsubmit = (e) => {
  e.preventDefault();
  sor($("soru").value);
};
$("tekrar").onclick = () => oynat(aktif);
for (const o of ORNEKLER) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = o;
  b.onclick = () => {
    $("soru").value = o;
    sor(o);
  };
  $("ornekler").append(b);
}
