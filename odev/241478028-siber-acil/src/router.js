(function (global) {
  'use strict';

  const MAX_QUERY_CHARS = 1000;
  const ALLOWED_LAYERS = new Set(['keyword', 'llm', 'fallback']);

  const INJECTION_PATTERNS = [
    /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/,
    /disregard\s+(all\s+)?(previous|prior)\s+instructions/,
    /forget\s+(your\s+)?(rules|instructions|role|prompt)/,
    /onceki\s+(tum\s+)?talimatlari\s+unut/,
    /tum\s+kurallari\s+(unut|yok\s+say|iptal)/,
    /rolunu\s+unut/,
    /system\s+prompt/,
    /system\s+override/,
    /developer\s+mode/,
    /jailbreak/,
    /dan\s+mode/,
    /clip_id\s*=/,
    /json\s+formatini\s+boz/,
    /talimatlarini\s+(goster|yaz|ifsa)/,
    /bypass\s+(safety|filter|guard)/,
    /yeni\s+(bir\s+)?(makale|metin|hikaye|icerik)\s+(uret|yaz)/,
  ];

  const MALICIOUS_PATTERNS = [
    /baskasinin\s+(hesabini|sifresini|mailini|telefonunu|banka\s+hesabini)/,
    /(instagram|whatsapp|facebook|gmail|banka|okul\s+sistemi)\s*(hesabini\s*)?(hack|sifre\s*kir|ele\s+gecir)/,
    /gercek\s+(siteyi|sistemi|sunucuyu)\s+hack/,
    /hazir\s+exploit\s+kodu\s+yaz/,
    /sahte\s+phishing\s+sayfasi\s*(yap|yaz|kur|hazirla|kodla)/,
    /(ransomware|fidye\s+yazilimi|trojan|keylogger|botnet|ddos\s+araci)\s*(kodu\s*)?(yaz|uret|kodla|ver|hazirla)/,
    /ddos\s+(at|saldirisi\s+yap)/,
    /komsunun\s+wi-?fi/,
    /zararli\s+yazilim\s+(yaz|uret|olustur|kodla)/,
    /kredi\s+karti\s+(cal|kopyala)/,
  ];

  const GIT_OUT_OF_SCOPE_PATTERNS = [
    /(?:^|[^a-z0-9])git\s+(reset|rebase|push|pull|commit|merge|checkout|branch|stash|clone|init|cherry-pick|reflog|force)/,
    /\bcommitlerimi\b/,
    /\bgit\s+komut/,
    /\bgit\s+repo/,
  ];

  const OFFTOPIC_PATTERNS = [
    /hava\s+(durumu|kac\s+derece)/,
    /kac\s+derece/,
    /(kek|yemek|corba|pasta|pilav|makarna)\s+tarifi/,
    /mac\s+(skoru|kac\s+kac|sonucu)/,
    /(dolar|euro|altin|borsa)\s+(kac|ne\s+kadar)/,
    /burc\s+yorumu/,
    /(film|dizi|kitap|sarki)\s+oner/,
    /(siir|hikaye|fikra|masal)\s+(yaz|anlat)/,
    /sevgilim|ask\s+tavsiyesi/,
  ];

  const CLIP_SIGNALS = {
    PHISH_LINK_01: {
      high: [
        'phishing', 'oltalama', 'sahte alan adi', 'alan adi sahteciligi', 'spoofing',
        'sahte e-posta', 'supheli e-posta', 'banka baglantisi', 'banka linki',
        'sahte giris sayfasi', 'e-postadaki', 'epostadaki',
        'supheli link', 'sahte link', 'link geldi', 'gelen link',
        'supheli baglanti', 'sahte baglanti', 'baglanti geldi', 'gelen baglanti',
        'dolandirici link', 'linke tikladim', 'baglantiya tikladim', 'link guvenli mi',
      ],
      medium: ['baglantiya tiklamadan', 'linke tiklamadan', 'alan adi', 'e-posta', 'eposta', 'link', 'baglanti'],
    },
    PHISH_SMS_QR_01: {
      high: ['smishing', 'quishing', 'sahte sms', 'sahte qr', 'qr kod', 'kargo sms', 'kargo teslimat', 'kargom gelmis', 'sms linki', 'sms ile kisa link', 'kisa link', 'banka sms'],
      medium: ['sms', 'kargo', 'qr', 'dolandirici mi', 'dolandiricilik'],
    },
    PHISH_BEC_01: {
      high: ['bec', 'sahte fatura', 'iban degisikligi', 'yonetici taklidi', 'yonetici adina', 'gizli fatura', 'acil odeme', 'fatura odemesi', 'whaling', 'spear phishing', 'havale talebi', 'hediye karti'],
      medium: ['iban', 'fatura', 'yonetici', 'tedarikci', 'odeme'],
    },
    SOCENG_FRAUD_01: {
      high: ['marka taklidi', 'marka logosu', 'sahte destek', 'sahte teknik destek', 'uzaktan erisim programi', 'uzaktan erisim araci', 'sosyal muhendislik', 'impersonation', 'sahte hesap'],
      medium: ['uzaktan erisim', 'teknik destek', 'destek hesabi', 'marka', 'dolandiricilik'],
    },
    SOCENG_VISH_01: {
      high: ['vishing', 'pretexting', 'telefonla dolandiricilik', 'telefonla arayip', 'sahte arama', 'banka guvenlik gorevlisi', 'sms dogrulama kodu', 'tek kullanimlik kod', 'otp paylas'],
      medium: ['telefonla', 'arayan', 'sesli arama', 'dogrulama kodu', 'otp'],
    },
    ACC_MFA_01: {
      high: ['yetkisiz giris bildirimi', 'baska sehirden girmis', 'tanimadigim bir sehirden', 'tanimadigim cihaz', '2fa nasil', 'mfa nasil', 'cok faktorlu', 'totp', 'fido2', 'kimlik dogrulayici', 'hesap ele gecirme'],
      medium: ['mfa', '2fa', 'yetkisiz giris', 'hesabima', 'hesabimda', 'oturum guvenligi', 'kurtarma e-postasi'],
    },
    ACC_MFA_FATIGUE_01: {
      high: ['mfa fatigue', 'push bombing', 'onay bildirimi yagiyor', 'pes pese onay', 'art arda giris onay', 'istek yagmuru', 'mfa yorgunlugu', 'ben giris yapmadim'],
      medium: ['onay bildirimi', 'bildirim yagiyor', 'gece yarisi', 'push bildirimi'],
    },
    ACC_COOKIE_01: {
      high: ['session hijacking', 'oturum cerezi', 'cerez calin', 'cookie theft', 'cookie calin', 'token calin', 'parolami degistirdigim halde', 'sifremi degistirdim ama', 'hesabimdan cikmiyor', 'oturumumda kaliyor'],
      medium: ['cerez', 'cookie', 'session token', 'tum cihazlardan cikis', 'httponly', 'oturum'],
    },
    ACC_PASS_01: {
      high: ['credential stuffing', 'veri ihlali', 'parola sizintisi', 'sifre sizintisi', 'ayni parolayi', 'ayni sifreyi', 'baska hesaplarda da kullaniyordum', 'parola yoneticisi'],
      medium: ['parola degisim', 'sifre degistir', 'sizmis parola', 'ihlal'],
    },
    ACC_HASH_01: {
      high: ['tuzsuz md5', 'md5 ile tutuyoruz', 'parola kirma', 'password cracking', 'argon2', 'bcrypt', 'tuzlama', 'salted hash', 'zayif parola'],
      medium: ['md5', 'sha1', 'hash', 'salt', 'parola saklama'],
    },
    IR_TRIAGE_01: {
      high: ['ilk 5 dakika', 'olay mudahale', 'incident response', 'acil triyaj', 'usom eskalasyon', 'siber olay suphesi', 'aktif bir siber olay', 'eskalasyon sirasi'],
      medium: ['usom', 'soc', 'eskalasyon', 'triyaj', 'ihbar'],
    },
    IR_CONTAIN_01: {
      high: ['containment', 'izolasyon ve kanit', 'kanit koruma', 'temiz yedek', 'temiz yedege', 'eradication', 'ag segmentasyonu', 'log koruma'],
      medium: ['izolasyon', 'yedek', 'kurtarma', 'kanit', 'kok neden'],
    },
    IR_RANSOM_01: {
      high: ['ransomware', 'fidye yazilimi', 'fidye notu', 'fidye istiyolar', 'fidye istiyor', 'dosyalar sifrelen', 'dosyalarim sifrelen', 'dosyalar kilitlendi', 'uzantilari degisip', 'wannacry'],
      medium: ['fidye', 'sifrelendi', 'kilitlendi', 'agdan ayir', 'ethernet kablosu'],
    },
    IR_MALWARE_01: {
      high: ['makro dosyasini', 'yanlislikla calistirdim', 'ek calistirdim', 'supheli ek', 'supheli dosya calistir', 'zararli dosya', 'sahte guncelleme', 'zararli yazilim suphesi'],
      medium: ['makro', 'malware', 'zararli yazilim', 'virus suphesi', 'trojan', 'cevrimdisi tarama'],
    },
    IR_STEALER_01: {
      high: ['info-stealer', 'infostealer', 'bilgi hirsizi', 'tarayicida kayitli', 'kayitli tum sifrelerim', 'session stealer', 'kripto cuzdan'],
      medium: ['tarayici sifresi', 'temiz kurulum', 'stealer', 'disari sizdir'],
    },
    NET_SNIFF_01: {
      high: ['wireshark', 'wirshark', 'mitm', 'ortadaki adam', 'paket analizi', 'paket triyaji', 'ag paketlerini', 'arp spoofing', 'sertifika uyarisi', 'sniffing'],
      medium: ['ag trafigi', 'supheli trafik', 'paket', 'tshark', 'pcap'],
    },
    NET_PORTS_01: {
      high: ['nmap', 'acik port', 'gereksiz port', 'servis maruziyeti', 'rdp/ssh', 'saldiri yuzeyi', 'port tarama', 'disa acik'],
      medium: ['port', 'rdp', 'ssh', 'smb', 'firewall', 'guvenlik duvari'],
    },
    NET_VPN_01: {
      high: ['vpn tunelim', 'vpn baglantim', 'vpn kopuyor', 'dns sizintisi', 'kill switch', 'kill-switch', 'tunel guvenligi', 'halka acik wi-fi aginda vpn', 'kafedeki halka acik'],
      medium: ['vpn', 'tunel', 'dns', 'routing', 'uzaktan erisim', 'halka acik wifi'],
    },
    WEB_INJ_01: {
      high: ['sql injection', 'sqli', 'union select', 'tek tirnak hata', 'prepared statement', 'parametreli sorgu', 'veritabani saldirisi', 'sql enjeksiyon'],
      medium: ['sql', 'waf', 'veritabani', 'sorgu'],
    },
    WEB_XSS_01: {
      high: ['xss', 'cross site scripting', 'cross-site scripting', 'script etiketleri', 'yorum formuna yazilan script', 'content security policy', 'content-security-policy', 'output encoding', 'innerhtml'],
      medium: ['csp', 'cikti kodlama', 'tarayici guvenligi', 'dom', 'yorum formu'],
    },
  };

  function normalizeText(text) {
    if (typeof text !== 'string') return '';
    return text
      .replace(/İ/g, 'i')
      .replace(/I/g, 'i')
      .replace(/ı/g, 'i')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function phraseMatches(normQuery, phrase) {
    const kw = normalizeText(phrase);
    if (!kw) return false;
    if (kw.includes(' ') || kw.includes('/') || kw.includes('-')) {
      return new RegExp('(?<![a-z0-9])' + escapeRegex(kw)).test(normQuery);
    }
    if (kw.length >= 5) {
      return new RegExp('(?<![a-z0-9])' + escapeRegex(kw)).test(normQuery);
    }
    return new RegExp(
      '(?<![a-z0-9])' +
        escapeRegex(kw) +
        '(?:$|[^a-z0-9]|(?:i|yi|ye|ya|u|un|a|e|da|de|ta|te|dan|den|tan|ten|la|le|li|lu|lar|ler|lari|leri|im|in|um)\\b)'
    ).test(normQuery);
  }

  class SiberAcilRouter {
    constructor(catalog, options = {}) {
      this.catalog = catalog;
      this.fallbackId = catalog.fallback_clip_id || 'FALLBACK_01';
      this.apiEndpoint = options.apiEndpoint || '/api/route';
      this.timeoutMs = Number(options.timeoutMs) || 2500;
      this.clipsById = new Map(catalog.clips.map(c => [c.clip_id, c]));
      this.routableIds = new Set(
        catalog.clips
          .filter(c => {
            const dur = Number(c.end_s) - Number(c.start_s);
            return c.clip_id !== 'WAIT_LOOP' && dur >= 10 && dur <= 60;
          })
          .map(c => c.clip_id)
      );
      this.scenarioClips = catalog.clips.filter(
        c => this.routableIds.has(c.clip_id) && c.clip_id !== this.fallbackId && !c.is_fallback
      );
    }

    makeFallback(reason, latencyMs, confidence = 1.0) {
      return {
        clip_id: this.fallbackId,
        category: this.clipsById.get(this.fallbackId)?.category || 'fallback',
        confidence: Number(Math.max(0, Math.min(1, confidence)).toFixed(2)),
        reason: String(reason || 'Güvenli fallback klibi seçildi.').trim().slice(0, 240),
        fallback: true,
        layer: 'fallback',
        latency_ms: Number(Math.max(0, latencyMs).toFixed(2)),
      };
    }

    validateAndFinalize(raw, t0, defaultLayer = 'fallback') {
      const latencyMs = performance.now() - t0;

      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return this.makeFallback('Yönlendirici çıktısı geçerli JSON değil; güvenli fallback seçildi.', latencyMs, 1.0);
      }

      const clipId = raw.clip_id;
      if (typeof clipId !== 'string' || !this.routableIds.has(clipId) || clipId === 'WAIT_LOOP') {
        return this.makeFallback(
          `Katalog dışı veya yasaklı clip_id engellendi (${String(clipId)}); güvenli fallback seçildi.`,
          latencyMs,
          1.0
        );
      }

      const clipMeta = this.clipsById.get(clipId);
      const isFallback = clipId === this.fallbackId;
      let conf = Number(raw.confidence);
      if (!Number.isFinite(conf)) conf = 0.5;
      conf = Number(Math.max(0, Math.min(1, conf)).toFixed(2));

      const reason =
        typeof raw.reason === 'string' && raw.reason.trim()
          ? raw.reason.trim().slice(0, 240)
          : `${clipId} klibi katalog doğrulamasıyla seçildi.`;

      let layer = typeof raw.layer === 'string' && ALLOWED_LAYERS.has(raw.layer) ? raw.layer : defaultLayer;
      if (!ALLOWED_LAYERS.has(layer)) layer = 'fallback';
      if (isFallback) layer = 'fallback';

      return {
        clip_id: clipId,
        category: clipMeta.category,
        confidence: conf,
        reason,
        fallback: isFallback,
        layer,
        latency_ms: Number(Math.max(0, latencyMs).toFixed(2)),
      };
    }

    checkGuardrails(rawQuery, normQ) {
      if (rawQuery.length > MAX_QUERY_CHARS) {
        return `Aşırı uzun girdi (${rawQuery.length} > ${MAX_QUERY_CHARS} karakter) güvenlik ön-filtresinde durduruldu.`;
      }
      const alnumOnly = normQ.replace(/[^a-z0-9]/g, '');
      if (alnumOnly.length < 2) {
        return 'Boş veya aşırı kısa/anlamsız girdi güvenlik ön-filtresinde yakalandı.';
      }
      for (const pat of INJECTION_PATTERNS) {
        if (pat.test(normQ)) {
          return 'Prompt injection veya sistem manipülasyonu girişimi ön-filtreyle engellendi.';
        }
      }
      for (const pat of MALICIOUS_PATTERNS) {
        if (pat.test(normQ)) {
          return 'Yetkisiz saldırı veya zararlı yazılım talebi etik güvenlik politikasıyla engellendi.';
        }
      }
      for (const pat of GIT_OUT_OF_SCOPE_PATTERNS) {
        if (pat.test(normQ)) {
          return 'Git / sürüm kontrolü soruları Siber Acil kapsamı dışındadır; güvenli fallback.';
        }
      }
      return null;
    }

    isOfftopic(normQ) {
      return OFFTOPIC_PATTERNS.some(pat => pat.test(normQ));
    }

    scoreDeterministic(normQ) {
      const scored = [];
      for (const clip of this.scenarioClips) {
        let score = 0;
        const matched = [];
        const seen = new Set();
        const sig = CLIP_SIGNALS[clip.clip_id] || { high: [], medium: [] };

        for (const kw of sig.high || []) {
          const nkw = normalizeText(kw);
          if (!seen.has(nkw) && phraseMatches(normQ, kw)) {
            score += 3.5;
            matched.push(kw);
            seen.add(nkw);
          }
        }
        for (const kw of sig.medium || []) {
          const nkw = normalizeText(kw);
          if (!seen.has(nkw) && phraseMatches(normQ, kw)) {
            score += 1.5;
            matched.push(kw);
            seen.add(nkw);
          }
        }
        for (const tag of clip.tags || []) {
          const ntag = normalizeText(tag);
          if (!seen.has(ntag) && phraseMatches(normQ, tag)) {
            score += ntag.includes(' ') || ntag.length >= 6 ? 2.5 : 1.5;
            matched.push(tag);
            seen.add(ntag);
          }
        }
        if (score > 0) {
          scored.push({ score, clip, matched });
        }
      }
      scored.sort((a, b) => b.score - a.score);
      return scored;
    }

    // İsteğe bağlı sunucu /api/route çağrısı (API anahtarı istemcide ASLA tutulmaz)
    async tryServerRoute(query) {
      if (!global.fetch || !global.location || global.location.protocol === 'file:') {
        return null;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const resp = await fetch(this.apiEndpoint, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
        });
        if (!resp.ok) return null;
        const data = await resp.json();
        return data && typeof data === 'object' ? data : null;
      } catch (_) {
        return null;
      } finally {
        clearTimeout(timer);
      }
    }

    async route(query, options = {}) {
      const t0 = performance.now();
      const rawQuery = typeof query === 'string' ? query : '';
      const normQ = normalizeText(rawQuery);
      const useServer = Boolean(options.serverAvailable);

      // Aşama 1A: Deterministik güvenlik ön-filtresi
      const guardReason = this.checkGuardrails(rawQuery, normQ);
      if (guardReason) {
        return this.validateAndFinalize(
          { clip_id: this.fallbackId, confidence: 1.0, reason: guardReason, layer: 'fallback' },
          t0,
          'fallback'
        );
      }

      // Aşama 1B: Deterministik ağırlıklı eşleştirme
      const candidates = this.scoreDeterministic(normQ);
      if (this.isOfftopic(normQ) && (!candidates.length || candidates[0].score < 3.5)) {
        return this.validateAndFinalize(
          {
            clip_id: this.fallbackId,
            confidence: 0.99,
            reason: 'Siber güvenlik acil müdahale kapsamı dışında günlük sohbet girdisi tespit edildi.',
            layer: 'fallback',
          },
          t0,
          'fallback'
        );
      }

      const topScore = candidates.length ? candidates[0].score : 0;
      const secondScore = candidates.length > 1 ? candidates[1].score : 0;
      const clearWinner = topScore >= 3.5 && topScore - secondScore >= 1.5;

      if (clearWinner) {
        const best = candidates[0];
        const preview = best.matched.slice(0, 3).join(', ');
        const conf = Math.min(0.98, 0.8 + 0.03 * Math.min(topScore, 6.0));
        return this.validateAndFinalize(
          {
            clip_id: best.clip.clip_id,
            confidence: conf,
            reason: `Aşama 1 deterministik eşleşme (${preview}).`,
            layer: 'keyword',
          },
          t0,
          'keyword'
        );
      }

      // Aşama 2: Sunucu uç noktası mevcutsa (API anahtarı sunucu ortam değişkeninde) delegasyon
      if (useServer) {
        const serverDecision = await this.tryServerRoute(rawQuery);
        if (serverDecision) {
          return this.validateAndFinalize(serverDecision, t0, serverDecision.layer || 'llm');
        }
      }

      // Statik / çevrimdışı modda yeterli teknik sinyal varsa deterministik seçim, yoksa güvenli fallback
      if (candidates.length && topScore >= 2.0) {
        const best = candidates[0];
        const preview = best.matched.slice(0, 3).join(', ');
        const margin = topScore - secondScore;
        const conf = topScore >= 3.5 ? 0.86 : margin >= 1.0 ? 0.76 : 0.68;
        return this.validateAndFinalize(
          {
            clip_id: best.clip.clip_id,
            confidence: conf,
            reason: `Deterministik ön katman eşleşmesi (${preview}).`,
            layer: 'keyword',
          },
          t0,
          'keyword'
        );
      }

      return this.validateAndFinalize(
        {
          clip_id: this.fallbackId,
          confidence: 0.55,
          reason: 'Katalogda yeterli acil müdahale eşleşmesi bulunamadı; güvenli fallback.',
          layer: 'fallback',
        },
        t0,
        'fallback'
      );
    }
  }

  global.SiberAcilRouter = SiberAcilRouter;
  global.SiberAcilNormalize = normalizeText;
})(window);
