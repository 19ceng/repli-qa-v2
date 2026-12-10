(function (global) {
  'use strict';

  const AXIS_ACCENTS = {
    phishing: '#f59e0b',
    account: '#38bdf8',
    incident: '#ef4444',
    network: '#22d3ee',
    fallback: '#f43f5e',
    loop: '#22c55e',
  };

  function formatClock(sec) {
    const total = Math.max(0, Math.floor(sec));
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }

  function extractYouTubeId(url) {
    if (typeof url !== 'string') return null;
    try {
      const u = new URL(url);
      if (u.hostname.includes('youtube.com')) {
        return u.searchParams.get('v');
      }
      if (u.hostname === 'youtu.be') {
        return u.pathname.replace(/^\//, '') || null;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function buildYouTubeEmbedUrl(clip, { autoplay = true } = {}) {
    const vid = extractYouTubeId(clip.source_url);
    if (!vid) return null;
    const start = Math.max(0, Math.floor(Number(clip.start_s) || 0));
    const end = Math.max(start + 10, Math.floor(Number(clip.end_s) || start + 30));
    const params = new URLSearchParams({
      start: String(start),
      end: String(end),
      autoplay: autoplay ? '1' : '0',
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
    });
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}?${params.toString()}`;
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createPosterDataUrl(clip, axisName) {
    const accent = AXIS_ACCENTS[clip.category] || '#38bdf8';
    const title = clip.title.length > 34 ? clip.title.slice(0, 33) + '…' : clip.title;
    const windowStr = `[${formatClock(clip.start_s)} – ${formatClock(clip.end_s)}] · ${clip.end_s - clip.start_s} sn`;
    const tagsPreview = (clip.tags || []).slice(0, 3).map(t => '#' + t).join('  ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 216">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0b111c"/>
          <stop offset="100%" stop-color="#131c2e"/>
        </linearGradient>
      </defs>
      <rect width="384" height="216" fill="url(#bg)"/>
      <rect x="14" y="14" width="356" height="188" rx="10" fill="#090e17" stroke="${accent}" stroke-opacity="0.48"/>
      <circle cx="32" cy="32" r="4.5" fill="#ef4444"/>
      <circle cx="47" cy="32" r="4.5" fill="#f59e0b"/>
      <circle cx="62" cy="32" r="4.5" fill="#22c55e"/>
      <text x="354" y="36" text-anchor="end" font-family="monospace" font-size="11" fill="${accent}">${escapeXml(clip.clip_id)}</text>
      <text x="28" y="70" font-family="monospace" font-size="11" fill="#94a3b8">${escapeXml(axisName.toUpperCase())}</text>
      <text x="28" y="100" font-family="sans-serif" font-weight="700" font-size="15" fill="#f8fafc">${escapeXml(title)}</text>
      <rect x="28" y="118" width="328" height="36" rx="6" fill="#0f172a" stroke="#1e293b"/>
      <text x="38" y="140" font-family="monospace" font-size="11" fill="${accent}">${escapeXml(windowStr)}</text>
      <text x="28" y="176" font-family="monospace" font-size="10.5" fill="#94a3b8">${escapeXml(tagsPreview.slice(0, 48))}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  class SiberAcilPlayer {
    constructor(canvas, iframeEl, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.iframe = iframeEl;
      this.onModeChange = options.onModeChange || function () {};
      this.onTimeUpdate = options.onTimeUpdate || function () {};
      this.mode = 'wait'; // 'wait' | 'youtube' | 'fallback'
      this.clip = null;
      this.axisName = '';
      this.playing = false;
      this.soundEnabled = true;
      this.currentTime = 0;
      this.duration = 12;
      this.lastFrameTs = 0;
      this.rafId = null;
      this.audioCtx = null;
      this.pingTimer = null;
      this.pingStep = 0;
    }

    ensureAudioContext() {
      if (!this.soundEnabled) return null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }

    playTone(freq, duration = 0.08, type = 'sine', gainPeak = 0.035) {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {}
    }

    startWaitAudioLoop() {
      this.stopWaitAudioLoop();
      if (!this.soundEnabled) return;
      const notes = [330, 440, 392, 523];
      const tick = () => {
        if (!this.playing || this.mode !== 'wait' || !this.soundEnabled) {
          this.stopWaitAudioLoop();
          return;
        }
        this.playTone(notes[this.pingStep % notes.length], 0.075, 'sine', 0.028);
        this.pingStep += 1;
      };
      tick();
      this.pingTimer = setInterval(tick, 480);
    }

    stopWaitAudioLoop() {
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
    }

    stopCanvasLoop() {
      this.playing = false;
      this.stopWaitAudioLoop();
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setSoundEnabled(enabled) {
      this.soundEnabled = Boolean(enabled);
      if (!this.soundEnabled) {
        this.stopWaitAudioLoop();
      } else if (this.playing && this.mode === 'wait') {
        this.startWaitAudioLoop();
      }
    }

    showWaitLoop({ autoplay = true } = {}) {
      this.stopCanvasLoop();
      this.mode = 'wait';
      this.clip = null;
      this.duration = 12;
      this.currentTime = 0;

      if (this.iframe) {
        this.iframe.src = 'about:blank';
        this.iframe.hidden = true;
      }
      this.canvas.hidden = false;
      this.renderCanvas();
      this.onModeChange({ mode: 'wait', playing: autoplay });
      this.onTimeUpdate('Bekleme Döngüsü · Aktif');

      if (autoplay) {
        this.playing = true;
        this.lastFrameTs = performance.now();
        this.startWaitAudioLoop();
        this.tickCanvas();
      }
    }

    loadClip(clip, axisName, { autoplay = true } = {}) {
      this.stopCanvasLoop();
      this.clip = clip;
      this.axisName = axisName || clip.category;
      const dur = Math.max(10, Number(clip.end_s) - Number(clip.start_s));
      this.duration = dur;
      this.currentTime = 0;

      const embedUrl = buildYouTubeEmbedUrl(clip, { autoplay });
      if (embedUrl && this.iframe) {
        this.mode = 'youtube';
        this.canvas.hidden = true;
        this.iframe.hidden = false;
        this.iframe.title = `${clip.clip_id} — ${clip.title}`;
        this.iframe.src = embedUrl;
        this.onModeChange({ mode: 'youtube', playing: autoplay, clip });
        this.onTimeUpdate(
          `Kesit: ${formatClock(clip.start_s)} – ${formatClock(clip.end_s)} (${dur} sn)`
        );
        return;
      }

      // YouTube dışı kaynak (ör. FALLBACK_01 resmi CISA/USOM yönlendirmesi): Canvas acil kartı oynat
      this.mode = 'fallback';
      if (this.iframe) {
        this.iframe.src = 'about:blank';
        this.iframe.hidden = true;
      }
      this.canvas.hidden = false;
      this.renderCanvas();
      this.onModeChange({ mode: 'fallback', playing: autoplay, clip });
      this.onTimeUpdate(`00:00 / ${formatClock(dur)} · Güvenli Fallback`);

      if (autoplay) {
        this.playing = true;
        this.lastFrameTs = performance.now();
        this.playTone(310, 0.12, 'triangle', 0.04);
        setTimeout(() => this.playTone(240, 0.14, 'triangle', 0.04), 110);
        this.tickCanvas();
      }
    }

    replayCurrentClip() {
      if (this.mode === 'wait') {
        this.showWaitLoop({ autoplay: true });
      } else if (this.clip) {
        this.loadClip(this.clip, this.axisName, { autoplay: true });
      }
    }

    tickCanvas() {
      if (!this.playing) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastFrameTs) / 1000);
      this.lastFrameTs = now;
      this.currentTime += dt;

      if (this.mode === 'wait') {
        if (this.currentTime >= this.duration) this.currentTime = 0;
        this.onTimeUpdate(`Bekleme Döngüsü · ${formatClock(this.currentTime)}`);
      } else {
        if (this.currentTime >= this.duration) {
          this.currentTime = this.duration;
          this.renderCanvas();
          this.onTimeUpdate(`${formatClock(this.currentTime)} / ${formatClock(this.duration)} · Tamamlandı`);
          this.stopCanvasLoop();
          this.onModeChange({ mode: this.mode, playing: false, clip: this.clip });
          return;
        }
        this.onTimeUpdate(`${formatClock(this.currentTime)} / ${formatClock(this.duration)} · Güvenli Fallback`);
      }

      this.renderCanvas();
      this.rafId = requestAnimationFrame(() => this.tickCanvas());
    }

    drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
      const words = String(text || '').split(' ');
      let line = '';
      let count = 0;
      for (let i = 0; i < words.length; i += 1) {
        const test = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(test).width > maxWidth && line) {
          count += 1;
          if (count >= maxLines) {
            ctx.fillText(line + '…', x, y);
            return;
          }
          ctx.fillText(line, x, y);
          line = words[i];
          y += lineHeight;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x, y);
    }

    renderCanvas() {
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const isWait = this.mode === 'wait';
      const accent = isWait ? '#22c55e' : '#f43f5e';

      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#070b14');
      bg.addColorStop(1, '#101828');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Üst durum çubuğu
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(28, 24, w - 56, 44);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.5;
      ctx.strokeRect(28, 24, w - 56, 44);
      ctx.globalAlpha = 1;

      const pulse = this.playing ? 0.55 + 0.45 * Math.sin(this.currentTime * 6) : 0.4;
      ctx.fillStyle = accent;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(52, 46, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.font = '600 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(
        isWait ? 'SOC BEKLEME DÖNGÜSÜ · JEV SYSTEM ONE TARAMA' : 'GÜVENLİ FALLBACK · FALLBACK_01',
        70,
        51
      );

      if (isWait) {
        this.renderWaitStage(ctx, w, h, accent);
      } else {
        this.renderFallbackStage(ctx, w, h, accent);
      }
    }

    renderWaitStage(ctx, w, h, accent) {
      const cx = 230;
      const cy = 275;
      const r = 112;

      ctx.strokeStyle = 'rgba(34, 197, 94, 0.25)';
      ctx.lineWidth = 1.5;
      [36, 72, 110].forEach(rad => {
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
      });

      const angle = this.currentTime * 2.9;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, 'rgba(34, 197, 94, 0.38)');
      grad.addColorStop(1, 'rgba(34, 197, 94, 0.02)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle - 0.65, angle);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      ctx.stroke();

      const tx = 390;
      const ty = 120;
      const tw = w - tx - 34;
      const th = 310;
      ctx.fillStyle = 'rgba(9, 14, 24, 0.92)';
      ctx.fillRect(tx, ty, tw, th);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.35)';
      ctx.strokeRect(tx, ty, tw, th);

      ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('Siber Acil Yönlendirme Hattı', tx + 22, ty + 44);

      const lines = [
        '[GUARD] Prompt injection ve kapsam hijyeni kontrol ediliyor...',
        '[STAGE-1] Phishing / Hesap / Olay / Ağ sinyalleri taranıyor...',
        '[CATALOG] 10–60 sn doğrulanmış kesit seçiliyor (sıfır üretim)...',
      ];
      ctx.font = '500 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      lines.forEach((line, idx) => {
        const active = Math.floor(this.currentTime * 1.6) % lines.length === idx;
        ctx.fillStyle = active ? '#4ade80' : '#94a3b8';
        ctx.fillText((active ? '▶ ' : '  ') + line, tx + 20, ty + 96 + idx * 42);
      });

      for (let i = 0; i < 24; i += 1) {
        const barH = 12 + Math.abs(Math.sin(this.currentTime * 5 + i * 0.45)) * 42;
        ctx.fillStyle = i % 3 === 0 ? '#4ade80' : '#166534';
        ctx.fillRect(tx + 22 + i * 20, ty + th - 26 - barH, 10, barH);
      }
    }

    renderFallbackStage(ctx, w, h, accent) {
      const clip = this.clip;
      const progress = this.duration > 0 ? Math.min(1, this.currentTime / this.duration) : 0;

      ctx.font = '700 27px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(clip ? clip.title : 'Güvenli Fallback', 36, 122);

      ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
      ctx.fillRect(36, 148, w - 72, 225);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.strokeRect(36, 148, w - 72, 225);

      ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#f1f5f9';
      this.drawWrappedText(
        ctx,
        clip ? clip.transcript : '',
        56,
        192,
        w - 112,
        28,
        5
      );

      ctx.font = '600 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#fda4af';
      ctx.fillText('Resmi Acil İhbar Kanalları: USOM (siberguvenlik.gov.tr) · ihbarweb.org.tr · CISA', 36, 422);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(36, h - 42, w - 72, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(36, h - 42, (w - 72) * progress, 8);
    }
  }

  global.SiberAcilPlayer = SiberAcilPlayer;
  global.SiberAcilCreatePoster = createPosterDataUrl;
  global.SiberAcilFormatClock = formatClock;
  global.SiberAcilBuildYouTubeEmbedUrl = buildYouTubeEmbedUrl;
})(window);
