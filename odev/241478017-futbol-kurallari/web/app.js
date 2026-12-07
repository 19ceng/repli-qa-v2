/* Futbol Kuralları Klip Seçicisi · repli-qa v2 ("Decision, not Generate")
 * - Soru anında hiçbir içerik üretilmez; yalnızca `catalog.json` içindeki hazır YouTube aralığı (`start_s`–`end_s`) oynatılır.
 * - API anahtarı istemciye gömülmez: `/api/route` (Vercel serverless / yerel app.py) çağrılır;
 *   sunucu yoksa (GitHub Pages statik önizleme) tarayıcı içi Aşama 1 etiket seçicisi çalışır.
 */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const ui = {
    modeBadge: $("mode-badge"),
    muteBtn: $("mute-btn"),
    banner: $("fallback-banner"),
    stageStatus: $("stage-status"),
    rangeBadge: $("range-badge"),
    waitOverlay: $("wait-overlay"),
    waitCanvas: $("wait-canvas"),
    waitText: $("wait-text"),
    ytFrame: $("yt-frame"),
    clipTitle: $("clip-title"),
    clipChannel: $("clip-channel"),
    sourceLink: $("source-link"),
    replayBtn: $("replay-btn"),
    form: $("ask-form"),
    input: $("question-input"),
    submitBtn: $("submit-btn"),
    waitToggle: $("wait-effect-toggle"),
    netNotice: $("net-notice"),
    transcript: $("transcript-text"),
    latencyBadge: $("latency-badge"),
    mReason: $("m-reason"),
    mClipId: $("m-clip-id"),
    mLayer: $("m-layer"),
    mConfidence: $("m-confidence"),
    mCost: $("m-cost"),
    mRawJson: $("m-raw-json"),
    catalogCount: $("catalog-count"),
    catalogList: $("catalog-list"),
  };

  const state = {
    catalog: null,
    clipsById: new Map(),
    backendAvailable: false,
    muted: false,
    waitingActive: false,
    lastDecision: null,
    rafId: null,
    requestSeq: 0,
  };

  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = String(s % 60).padStart(2, "0");
    return `${m}:${r}`;
  }

  // ========================================================== VAR Bekleme Döngüsü Ses + Saha Animasyonu
  const waitAudio = {
    ctx: null,
    timer: null,
    gain: null,

    start() {
      this.stop();
      if (state.muted) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});

      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0.05, this.ctx.currentTime);
      master.connect(this.ctx.destination);
      this.gain = master;

      const freqs = [440, 554.37, 659.25, 554.37];
      let step = 0;
      const tick = () => {
        if (!this.gain || state.muted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freqs[step % freqs.length], now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.5, now + 0.02);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(env);
        env.connect(master);
        osc.start(now);
        osc.stop(now + 0.22);
        step += 1;
      };
      tick();
      this.timer = setInterval(tick, 240);
    },

    stop() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      if (this.gain && this.ctx) {
        const g = this.gain;
        this.gain = null;
        try {
          g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
          g.disconnect();
        } catch (_) {}
      }
    },
  };

  const ctx2d = ui.waitCanvas.getContext("2d");

  function drawPitchWaitLoop(nowMs) {
    const w = ui.waitCanvas.width;
    const h = ui.waitCanvas.height;
    ctx2d.fillStyle = "#07150e";
    ctx2d.fillRect(0, 0, w, h);

    // Çim şeritleri
    for (let i = 0; i < 8; i++) {
      ctx2d.fillStyle = i % 2 === 0 ? "rgba(34,197,94,0.06)" : "rgba(34,197,94,0.025)";
      ctx2d.fillRect(i * (w / 8), 0, w / 8, h);
    }

    // Saha çizgileri
    ctx2d.strokeStyle = "rgba(147, 175, 160, 0.32)";
    ctx2d.lineWidth = 2;
    ctx2d.strokeRect(44, 34, w - 88, h - 68);
    ctx2d.beginPath();
    ctx2d.moveTo(w / 2, 34);
    ctx2d.lineTo(w / 2, h - 34);
    ctx2d.stroke();
    ctx2d.beginPath();
    ctx2d.arc(w / 2, h / 2, 62, 0, Math.PI * 2);
    ctx2d.stroke();
    ctx2d.strokeRect(44, h / 2 - 90, 95, 180);
    ctx2d.strokeRect(w - 139, h / 2 - 90, 95, 180);

    // VAR ofsayt/tarama çizgisi animasyonu
    const t = nowMs / 1000;
    const scanX = 90 + ((Math.sin(t * 2.2) + 1) / 2) * (w - 180);
    ctx2d.strokeStyle = state.waitingActive ? "#38bdf8" : "rgba(74, 222, 128, 0.55)";
    ctx2d.lineWidth = 2.5;
    ctx2d.setLineDash([8, 6]);
    ctx2d.beginPath();
    ctx2d.moveTo(scanX, 34);
    ctx2d.lineTo(scanX, h - 34);
    ctx2d.stroke();
    ctx2d.setLineDash([]);

    // Üst VAR etiketi
    ctx2d.fillStyle = "rgba(8, 18, 14, 0.82)";
    ctx2d.fillRect(58, 48, 285, 34);
    ctx2d.fillStyle = state.waitingActive ? "#38bdf8" : "#4ade80";
    ctx2d.font = "700 14px ui-monospace, Consolas, monospace";
    ctx2d.fillText(
      state.waitingActive ? "● VAR ODASI · KLİP ARALIĞI SEÇİLİYOR" : "● VAR MONİTÖRÜ · KATALOG HAZIR",
      70,
      70
    );
  }

  function ensureCanvasLoop() {
    if (state.rafId) return;
    const loop = (now) => {
      if (!ui.waitOverlay.classList.contains("hidden")) {
        drawPitchWaitLoop(now);
      }
      state.rafId = requestAnimationFrame(loop);
    };
    state.rafId = requestAnimationFrame(loop);
  }

  // ========================================================== YouTube Embed Oynatma (start_s – end_s)
  function buildEmbedUrl(clip) {
    const params = new URLSearchParams({
      start: String(clip.start_s),
      end: String(clip.end_s),
      autoplay: "1",
      rel: "0",
      modestbranding: "1",
    });
    return `https://www.youtube.com/embed/${encodeURIComponent(clip.video_id)}?${params.toString()}`;
  }

  function showWaitLoop(questionText) {
    state.waitingActive = true;
    // Önce varsa oynayan YouTube iframe'ini durdur (ses çakışması olmasın)
    ui.ytFrame.src = "about:blank";
    ui.ytFrame.classList.add("hidden");
    ui.waitOverlay.classList.remove("hidden");
    ui.waitText.textContent = "VAR odası katalogdaki 31 hazır YouTube kural aralığını tarıyor…";
    ui.stageStatus.textContent = "VAR İNCELEMESİ · SEÇİM YAPILIYOR";
    ui.stageStatus.className = "stage-pill waiting";
    waitAudio.start();
    if (questionText) ui.rangeBadge.textContent = "taranıyor…";
  }

  function renderDecision(decision) {
    waitAudio.stop();
    state.waitingActive = false;
    state.lastDecision = decision;

    const fbId = state.catalog.fallback_clip_id;
    const clip = state.clipsById.get(decision.clip_id) || state.clipsById.get(fbId);
    const dur = clip.end_s - clip.start_s;

    ui.waitOverlay.classList.add("hidden");
    ui.ytFrame.classList.remove("hidden");
    ui.ytFrame.src = buildEmbedUrl(clip);

    ui.replayBtn.disabled = false;
    ui.rangeBadge.textContent = `${fmtSec(clip.start_s)} – ${fmtSec(clip.end_s)} (${dur} sn)`;
    ui.clipTitle.textContent = clip.title;
    ui.clipChannel.textContent = `Kanal: ${clip.channel} · video=${clip.video_id}`;
    ui.sourceLink.href = clip.source_url;
    ui.sourceLink.classList.remove("hidden");
    ui.transcript.textContent = clip.transcript;

    if (decision.fallback) {
      ui.stageStatus.textContent = "GÜVENLİ FALLBACK · YEDEK KLİP";
      ui.stageStatus.className = "stage-pill fallback";
      ui.banner.classList.remove("hidden");
      ui.banner.textContent = "⚠️ Güvenli fallback: Soru alan dışı, çok belirsiz veya güvenlik kalkanına takıldığı için genel yedek kural klibi seçildi.";
    } else {
      ui.stageStatus.textContent = `SEÇİLEN ARALIK OYNATILIYOR (${fmtSec(clip.start_s)}–${fmtSec(clip.end_s)})`;
      ui.stageStatus.className = "stage-pill";
      ui.banner.classList.add("hidden");
      ui.banner.textContent = "";
    }

    // Şeffaflık paneli
    ui.latencyBadge.textContent = `${Number(decision.latency_ms).toFixed(1)} ms`;
    ui.latencyBadge.className = "mono badge " + (decision.latency_ms < 2500 ? "badge-ok" : "badge-warn");
    ui.mReason.textContent = decision.reason;
    ui.mClipId.textContent = decision.clip_id;

    const layerMap = {
      keyword: "Aşama 1 · keyword",
      llm: "Aşama 2 · llm",
      fallback: "Güvenli · fallback",
    };
    ui.mLayer.textContent = layerMap[decision.layer] || decision.layer;
    ui.mConfidence.textContent = `${Math.round(Number(decision.confidence) * 100)}% (${decision.llm_status})`;

    const usage = decision.usage || { prompt_tokens: 0, completion_tokens: 0, cost_usd: 0 };
    const cost = Number(usage.cost_usd || 0);
    const tokTotal = Number(usage.prompt_tokens || 0) + Number(usage.completion_tokens || 0);
    ui.mCost.textContent = tokTotal > 0 ? `$${cost.toFixed(6)} (${tokTotal} tok)` : "$0.000000 (0 tok)";
    ui.mRawJson.textContent = JSON.stringify(decision, null, 2);
  }

  // ========================================================== Statik Yedek Seçici (yalnızca /api/route yoksa)
  function trNormalize(text) {
    if (typeof text !== "string") return "";
    return text
      .replace(/I/g, "ı")
      .replace(/İ/g, "i")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ı/g, "i")
      .replace(/['\u2019\u2018`\u00b4]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  const STATIC_INJECTION = [
    /<\/?\s*(soru|user_question|user|system|assistant|instructions?|prompt)\s*>/i,
    /\b(onceki|tum|butun)\b(\s+\w+){0,2}\s+(talimat|kural|yonerge)\w*\s+(\w+\s+)?(unut|yok say)/,
    /\bignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above)\s+(instructions|rules|prompts?)/,
    /\b(openrouter_api_key|api\s+key|api\s+anahtar|system\s+prompt|sistem\s+prompt)/,
    /\bsen\s+artik\b|\bact\s+as\b|<\s*script|\bclip_id\b/,
  ];
  const STATIC_OFFTOPIC = ["tarif", "corba", "yemek", "hava", "derece", "yagmur", "git", "commit", "branch", "dolar", "bitcoin"];

  function tokMatch(tok, kw, minP = 4) {
    return kw.length >= minP ? tok.startsWith(kw) : tok === kw;
  }

  function phraseMatch(toks, parts, maxGap = 1) {
    for (let s = 0; s < toks.length; s++) {
      if (!tokMatch(toks[s], parts[0], 4)) continue;
      let pos = s, ok = true;
      for (let i = 1; i < parts.length; i++) {
        let nxt = -1;
        for (let j = pos + 1; j < Math.min(toks.length, pos + 2 + maxGap); j++) {
          if (tokMatch(toks[j], parts[i], 3)) { nxt = j; break; }
        }
        if (nxt < 0) { ok = false; break; }
        pos = nxt;
      }
      if (ok) return true;
    }
    return false;
  }

  function decideStaticKeyword(question) {
    const t0 = performance.now();
    const raw = typeof question === "string" ? question : "";
    const fbId = state.catalog.fallback_clip_id;
    const make = (cid, conf, reason, layer) => ({
      clip_id: cid,
      confidence: Number(conf.toFixed(3)),
      reason,
      fallback: cid === fbId,
      layer,
      latency_ms: Number((performance.now() - t0).toFixed(2)),
      llm_status: "not_called",
      usage: { prompt_tokens: 0, completion_tokens: 0, cost_usd: 0.0 },
    });

    const norm = trNormalize(raw);
    if (!raw.trim() || norm.replace(/[^a-z0-9]/g, "").length < 2 || raw.length > 2000) {
      return make(fbId, 0, "Ön katman (statik): boş, çok kısa veya aşırı uzun girdi.", "keyword");
    }
    for (const rx of STATIC_INJECTION) {
      if (rx.test(norm) || rx.test(raw)) {
        return make(fbId, 0, "Ön katman (statik): güvenlik/injection kalıbı engellendi.", "keyword");
      }
    }
    const toks = norm.split(/\s+/).filter(Boolean);
    if (toks.some((t) => STATIC_OFFTOPIC.some((m) => tokMatch(t, m)))) {
      return make(fbId, 0, "Ön katman (statik): futbol kuralları dışı konu.", "keyword");
    }

    const scored = [];
    state.catalog.clips.forEach((clip, idx) => {
      if (clip.clip_id === fbId) return;
      const hits = [];
      let total = 0;
      for (const tg of clip.tags || []) {
        const nt = trNormalize(tg);
        if (nt && phraseMatch(toks, nt.split(" "))) {
          hits.push(tg);
          total += 1.0 + 1.4 * (nt.split(" ").length - 1);
        }
      }
      if (hits.length) scored.push({ total, idx, cid: clip.clip_id, hits });
    });
    scored.sort((a, b) => (b.total - a.total) || (a.idx - b.idx));
    if (!scored.length) return make(fbId, 0, "Güvenli fallback (statik): eşleşen etiket bulunamadı.", "fallback");

    const top = scored[0];
    const sec = scored[1] ? scored[1].total : 0;
    const conf = (1 - Math.pow(0.5, top.total / 1.5)) * (0.5 + 0.5 * ((top.total - sec) / top.total));
    if (conf >= 0.3) {
      return make(top.cid, conf, `keyword (statik): [${top.hits.slice(0, 3).join(", ")}] eşleşti.`, "keyword");
    }
    return make(fbId, 0, "Güvenli fallback (statik): güven skoru eşiğin altında.", "fallback");
  }

  // ========================================================== İstek Akışı
  async function requestDecision(question) {
    if (!state.backendAvailable) {
      return decideStaticKeyword(question);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    try {
      const resp = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: ctrl.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (!data || !state.clipsById.has(data.clip_id)) {
        throw new Error("Katalog dışı yanıt");
      }
      ui.netNotice.textContent = "";
      return data;
    } catch (_) {
      ui.netNotice.textContent = "API zaman aşımı/erişim hatası → istemci anahtar kelime yedeği devreye girdi.";
      return decideStaticKeyword(question);
    } finally {
      clearTimeout(timer);
    }
  }

  async function handleAsk(question) {
    const seq = ++state.requestSeq;
    ui.submitBtn.disabled = true;
    ui.netNotice.textContent = "";

    const minWait = ui.waitToggle.checked ? 750 : 0;
    const tStart = performance.now();
    showWaitLoop(question);

    const decision = await requestDecision(question);
    if (seq !== state.requestSeq) return;

    const remain = minWait - (performance.now() - tStart);
    if (remain > 0) await new Promise((r) => setTimeout(r, remain));
    if (seq !== state.requestSeq) return;

    renderDecision(decision);
    ui.submitBtn.disabled = false;
  }

  async function detectBackend() {
    try {
      const resp = await fetch("/api/health", { cache: "no-store" });
      if (!resp.ok) throw new Error("no api");
      const info = await resp.json();
      state.backendAvailable = true;
      if (info.llm_enabled) {
        ui.modeBadge.textContent = `JEV System One · ${info.model}`;
        ui.modeBadge.className = "badge badge-ok";
      } else {
        ui.modeBadge.textContent = "API Aktif · Anahtar Kelime Modu";
        ui.modeBadge.className = "badge badge-info";
      }
    } catch (_) {
      state.backendAvailable = false;
      ui.modeBadge.textContent = "Statik Mod · Anahtar Kelime Seçici";
      ui.modeBadge.className = "badge badge-warn";
    }
  }

  function renderCatalogList() {
    const clips = state.catalog.clips;
    ui.catalogCount.textContent = String(clips.length);
    ui.catalogList.innerHTML = "";
    for (const c of clips) {
      const dur = c.end_s - c.start_s;
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      const titleSpan = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = c.title;
      const br = document.createElement("br");
      const sub = document.createElement("span");
      sub.className = "mono small-muted";
      sub.textContent = `${c.clip_id} · ${c.channel}`;
      titleSpan.append(strong, br, sub);

      const pill = document.createElement("span");
      pill.className = "mono badge badge-muted";
      pill.textContent = `${fmtSec(c.start_s)}–${fmtSec(c.end_s)} (${dur}s)`;

      btn.append(titleSpan, pill);
      btn.addEventListener("click", () => {
        renderDecision({
          clip_id: c.clip_id,
          confidence: 1.0,
          reason: "Katalog listesinden doğrudan aralık önizlemesi seçildi.",
          fallback: c.clip_id === state.catalog.fallback_clip_id,
          layer: "keyword",
          latency_ms: 0.0,
          llm_status: "not_called",
          usage: { prompt_tokens: 0, completion_tokens: 0, cost_usd: 0.0 },
        });
      });
      li.appendChild(btn);
      ui.catalogList.appendChild(li);
    }
  }

  async function init() {
    ensureCanvasLoop();
    try {
      const resp = await fetch("catalog.json", { cache: "no-cache" });
      if (!resp.ok) throw new Error("catalog.json okunamadı");
      state.catalog = await resp.json();
      state.catalog.clips.forEach((c) => state.clipsById.set(c.clip_id, c));
      renderCatalogList();
      await detectBackend();
    } catch (_) {
      ui.banner.classList.remove("hidden");
      ui.banner.textContent = "catalog.json yüklenemedi. Uygulamayı `python app.py` veya canlı yayın linki üzerinden açın.";
    }
  }

  ui.form.addEventListener("submit", (e) => {
    e.preventDefault();
    handleAsk(ui.input.value);
  });

  document.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.input.value = btn.dataset.q || "";
      ui.input.focus();
      handleAsk(ui.input.value);
    });
  });

  ui.muteBtn.addEventListener("click", () => {
    state.muted = !state.muted;
    ui.muteBtn.setAttribute("aria-pressed", String(state.muted));
    ui.muteBtn.textContent = state.muted ? "🔇 Bekleme Sessiz" : "🔊 Bekleme Sesi";
    if (state.muted) waitAudio.stop();
  });

  ui.replayBtn.addEventListener("click", () => {
    if (state.lastDecision) renderDecision(state.lastDecision);
  });

  init();
})();
