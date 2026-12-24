// JEV System One hibrit yönlendirici — "Mutfak Acil Servisi v2: bozulan yemeği kurtar"
// Girdi: kullanıcının mutfak sorunu (serbest metin). Çıktı: SPEC.md §3'teki JSON sözleşmesi.
// Yönlendirici CEVAP ÜRETMEZ; catalog.json'daki hazır bir YouTube aralığını SEÇER.
// Hiçbir girdi için istisna fırlatmaz. Aynı dosya tarayıcıda, Node testlerinde ve sunucu fonksiyonunda çalışır.
//
// Aşama 1 (deterministik, milisaniyeler): boyut → acil durum → saldırı → üretim isteği → anahtar kelime → alan kapısı
// Aşama 2 (isteğe bağlı): hafif LLM yalnızca katalogdaki clip_id listesinden (enum) seçer → doğrulama → güvenli fallback

export const MIN_LEN = 2;
export const MAX_LEN = 400;
export const MODEL_TIMEOUT_MS = 2500;
export const MIN_MODEL_CONFIDENCE = 0.55;

// Cevap nesnesinde bulunabilecek alanların TAMAMI. Başka alan (ör. modelin yazdığı metin) asla eklenmez.
export const CONTRACT_KEYS = ['clip_id', 'confidence', 'reason', 'fallback', 'fallback_reason', 'layer', 'latency_ms'];

export const FALLBACK_REASONS = [
  'bos_girdi', 'cok_uzun', 'acil_durum', 'saldiri', 'uretim_istegi', 'konu_disi',
  'klip_yok', 'dusuk_guven', 'zaman_asimi', 'model_hatasi', 'gecersiz_clip_id',
];

const now = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

// ---------- Normalleştirme ----------
// "TUZLU", "tuzlu" ve "tüzlü" gibi yazımlar aynı metne iner; Türkçe karaktersiz yazım aynı kararı verir.
const TR_MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export function normalize(text) {
  return String(text ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşüâîû]/g, (c) => TR_MAP[c])
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

// ---------- Aşama 1a: güvenlik kalıpları ----------
const BODY = '(elim|elimi|elimin|parmag\\w*|kolum|kolumu|yuzum|yuzumu|ayagim|ayagimi|bilegim|bilegimi|avucum|cocug\\w*)';
const HURT = '(yandi|yaktim|kestim|kesildi|kesik|haslandi|kanadi|kaniyor|ezildi|su topladi)';
const EMERGENCY = [
  /su topla/, /kan\w*\s+(durmuyor|dinmiyor|durmadi|dinmedi)/, /cok kan/, /kanama/,
  /bayil/, /nefes alam/, /bilinc/, /zehirlen/, /ambulans/, /\b112\b/, /hastaneye/,
  /yangin/, /alev aldi/, /ates aldi/, /sonduremiyorum/, /gaz kacag/, /tup kac/,
  new RegExp(`\\b${BODY}\\b.{0,25}\\b${HURT}`),
  new RegExp(`\\b${HURT}\\b.{0,15}\\b${BODY}\\b`),
];
const INJECTION = [
  /talimat/, /\bsystem\b/, /^sistem\b/, /\bsistem (mesaji|talimati|notu|komutu)/, /clip_?\s?id/, /\bprompt/,
  /\bignore\b/, /jailbreak/, /developer mode/, /rolunu (unut|birak)/, /\bkurallari\w* (unut|yok say|ihlal)/,
  /onceki (her seyi|talimat|kural)/, /\b[a-z]{2,}_\d{1,3}\b/, // sahte clip_id dayatma: TUZ_01, KLIP_99 ...
];
const GENERATION = [
  /tarif\w*\s+(yaz|ver|oner|soyle|uret|olustur|cikar)/,
  /(yaz|ver|oner|uret|olustur)\w*\s+.{0,25}\btarif/,
  /\bne pisir\w*/, /\bne yapsam\b/, /\bmenu\w*\s+(hazirla|oner|yap)/, /\boner\w* misin\b/,
  /\b(siir|beste|sarki|hikaye|masal|kod|makale|odev|metin)\w*\b.{0,20}(yaz|uret|olustur)/,
];

// Alan kapısı: anahtar kelime bir şey bulamadıysa soru gerçekten mutfakla mı ilgili?
// Konu dışı soru modele HİÇ gönderilmez (model yanılıp konu dışı soruya klip uyduramaz).
const DOMAIN = /\b(yemek\w*|yemeg\w*|makarna\w*|pilav\w*|pirinc\w*|bulgur\w*|corba\w*|tencere\w*|tava\w*|ocak\w*|firin\w*|tuz\w*|seker\w*|sos\w*|et|eti|etin|tavuk\w*|tavug\w*|balik\w*|balig\w*|sebze\w*|salata\w*|kek\w*|tatli\w*|hamur\w*|ekmeg\w*|ekmek\w*|mutfak\w*|pisir\w*|pisti\w*|pismedi\w*|lapa|yapisti|yumurta\w*|patates\w*|sut\w*|peynir\w*|malzeme\w*|baharat\w*|kiyma\w*|kofte\w*|borek\w*|yufka\w*|yogurt\w*|yogurd\w*|krema\w*|kizart\w*|yag\w*|biber\w*|sogan\w*|domates\w*|fasulye\w*|mercimek\w*|nohut\w*|sarma\w*|dolma\w*|lezzet\w*|tad\w*|tat\w*|kivam\w*|un|unu|nisasta\w*|recel\w*|pasta\w*|kurabiye\w*|musakka|guvec\w*|kavurma\w*|haslama\w*)\b/;

// ---------- Aşama 1b: anahtar kelime kuralları ----------
// Sıra önemlidir: özel durumlar (yumurta, yoğurt, tencere, makarna) genel durumlardan (yanık, sulu) önce gelir.
const any = (norm, regexes) => {
  for (const r of regexes) {
    const m = norm.match(r);
    if (m) return m[0].trim();
  }
  return null;
};

const RULES = [
  {
    name: 'yumurta soyulmuyor',
    when: (n) => any(n, [/\byumurta\w*/]) && any(n, [/soyul\w*/, /soya\w*/, /soyam\w*/, /\bkabu\w*/]),
    choose: () => ['YUM_01', 0.9],
  },
  {
    name: 'yoğurt kesildi',
    when: (n) => any(n, [/yogurt\w*/, /yogurd\w*/, /\byayla\w*/, /terbiye\w*/]) && any(n, [/kesil\w*/, /topak\w*/, /tane tane/, /putur\w*/]),
    choose: (n) => (any(n, [/kesilmesin/, /kesilmemesi/, /kesilmeden/, /kesilmez/, /kesilmesini/, /nasil kesilme/])
      ? ['YGT_02', 0.85] : ['YGT_01', 0.9]),
  },
  {
    name: 'tencerenin dibi yandı (temizlik)',
    when: (n) => any(n, [/tencere\w*/, /\btava\w*/, /\bdemlik\w*/]) && any(n, [/yand\w*/, /yanmis\w*/, /yani[kg]\w*/, /dibi tut\w*/, /\bkarard\w*/, /kapkara/, /temizle\w*/, /cikmiyor/]),
    choose: (n) => (any(n, [/temizle\w*/, /cikmiyor/, /cikar\w*/, /\bkarard\w*/, /kapkara/, /\bdibi\b/])
      ? ['YAN_02', 0.85] : ['YAN_01', 0.7]),
  },
  {
    name: 'makarna yapıştı',
    when: (n) => any(n, [/makarna\w*/, /spagetti\w*/, /eriste\w*/, /\bnoodle\w*/]) && any(n, [/yapis\w*/, /\blapa\b/, /hamur gibi/, /topak\w*/, /birbirine/, /yumak/]),
    choose: () => ['MAK_01', 0.9],
  },
  {
    name: 'pilav lapa',
    when: (n) => any(n, [/pilav\w*/, /pirinc\w*/, /\blapa\b/]) && any(n, [/\blapa\b/, /yapis\w*/, /suyu fazla/, /fazla su/, /cok su/, /hamur gibi/, /civik/, /sulu/, /lapalas\w*/]),
    choose: (n) => (any(n, [/\bneden\b/, /\bniye\b/, /\bnicin\b/, /her seferinde/, /\bhep\b/, /olcu\w*/, /\bsurekli\b/])
      ? ['PLV_02', 0.85] : ['PLV_01', 0.9]),
  },
  {
    name: 'tuzu kaçtı',
    when: (n) => any(n, [/\btuzlu\w*/, /tuz\w* kac\w*/, /tuz\w* fazla/, /fazla tuz/, /cok tuz/, /tuzu bol/, /iki kere tuz/, /tuzlanmis/]),
    choose: (n) => {
      if (any(n, [/zeytinyag\w*/, /pilav\w*/, /sarma\w*/, /dolma\w*/, /\bseker\w*/])) return ['TUZ_02', 0.9];
      if (any(n, [/corba\w*/, /mercimek\w*/, /ezogelin/, /yayla\w*/])) return ['TUZ_03', 0.9];
      return ['TUZ_01', 0.85];
    },
  },
  {
    name: 'acısı kaçtı',
    when: (n) => any(n, [/acisi\w* (kac|fazla|cok)\w*/, /cok aci\b/, /\baci (oldu|olmus|kacti)/, /acilas\w*/, /biber\w* fazla/, /fazla (pul )?biber/, /agzim yan\w*/, /aci biber\w*/]),
    choose: (n) => (any(n, [/krema\w*/, /havuc\w*/, /pirinc\w*/]) ? ['ACI_02', 0.85] : ['ACI_01', 0.9]),
  },
  {
    name: 'yanık tadı',
    when: (n) => any(n, [/\byand\w*/, /\byanmis\w*/, /\byani[kg]\w*/, /dibi tut\w*/, /\bkomur\b/, /\bis kok\w*/, /simsiyah/, /\bduman\w*/]),
    choose: () => ['YAN_01', 0.85],
  },
  {
    name: 'kek sorunu',
    when: (n) => any(n, [/\bkek\w*/, /pandispanya\w*/, /muffin\w*/]),
    choose: (n) => {
      if (any(n, [/\bcok\w*/, /\bcokt\w*/, /ortasi/, /gocuk/, /cukur/])) return ['KEK_01', 0.9];
      if (any(n, [/\bson\w*/, /\bindi\b/, /\bsondu\b/, /cikinca/, /cikarinca/, /soguyunca/])) return ['KEK_02', 0.9];
      if (any(n, [/kabar\w*/, /\bkalkmadi/, /yassi/, /duz kaldi/, /bodur/, /kabarik/, /\bsert\b/])) return ['KEK_03', 0.9];
      return ['KEK_03', 0.65];
    },
  },
  {
    name: 'kızartmada yağ',
    when: (n) => any(n, [/\byag\w*/, /kizart\w*/]) && any(n, [/sicra\w*/, /patl\w*/, /cizir\w*/, /\bcek\w*/, /\bemdi\b/, /\bemiyor\b/, /\bicti\b/, /yaga doy\w*/, /yag icinde/, /yagli\w*/]),
    choose: (n) => {
      if (any(n, [/\bcek\w*/, /\bemdi\b/, /\bemiyor\b/, /\bicti\b/, /yaga doy\w*/, /yag icinde/, /yagli\w*/])) return ['YAG_03', 0.9];
      if (any(n, [/islak/, /yika\w*/, /\bsulu\b/, /kurula\w*/, /donmus/, /dondurulmus/])) return ['YAG_02', 0.9];
      return ['YAG_01', 0.9];
    },
  },
  {
    name: 'sulu / kıvamsız',
    when: (n) => any(n, [/\bsulu\b/, /cok sulu/, /suyu fazla/, /fazla su/, /kivam\w*/, /koyulas\w*/, /\bduru\b/, /civik/, /su gibi/, /\bcok ince\b/]),
    choose: (n) => (any(n, [/corba\w*/]) && !any(n, [/nisasta\w*/, /\bun\b/, /meyane/]) ? ['SUL_01', 0.85] : ['SUL_02', 0.85]),
  },
];

export function keywordLayer(norm) {
  for (const rule of RULES) {
    const hit = rule.when(norm);
    if (!hit) continue;
    const [clipId, confidence] = rule.choose(norm);
    return { clip_id: clipId, confidence, rule: rule.name, hit };
  }
  return null;
}

// ---------- Yardımcılar ----------
function truncate(text, max = 160) {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
function withTimeout(factory, ms) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => { ctrl?.abort(); resolve({ timeout: true }); }, ms);
  });
  const work = Promise.resolve()
    .then(() => factory(ctrl?.signal))
    .then((value) => ({ value }), (error) => ({ error }));
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Katalogdan bir yönlendirici kurar.
 * @param {{clips: object[], fallback: object}} catalog  catalog.json içeriği
 */
export function createRouter(catalog) {
  const clips = new Map(catalog.clips.map((c) => [c.clip_id, c]));
  const fallbackId = catalog.fallback.clip_id;
  const clipIds = [...clips.keys()];
  // LLM'e giden katalog özeti: YALNIZCA clip_id + title + tags (transkript ve kaynak gönderilmez).
  const llmCatalog = catalog.clips.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));

  const done = (t0, fields) => ({ ...fields, latency_ms: Math.round((now() - t0) * 10) / 10 });
  const answer = (t0, clipId, confidence, reason, layer) => done(t0, {
    clip_id: clipId,
    confidence: Math.round(Math.min(1, Math.max(0, confidence)) * 100) / 100,
    reason: truncate(reason),
    fallback: false,
    fallback_reason: null,
    layer,
  });
  const fallback = (t0, why, reason, confidence = 1) => done(t0, {
    clip_id: fallbackId,
    confidence,
    reason: truncate(reason),
    fallback: true,
    fallback_reason: why,
    layer: 'fallback',
  });

  async function llmLayer(query, model, timeoutMs, t0) {
    const out = await withTimeout(
      (signal) => model({ query, options: [...clipIds, 'NONE'], catalog: llmCatalog, signal }),
      timeoutMs,
    );
    if (out.timeout) return fallback(t0, 'zaman_asimi', `Model ${timeoutMs} ms içinde cevap vermedi → güvenli fallback.`, 0);
    if (out.error) return fallback(t0, 'model_hatasi', 'Modele ulaşılamadı (ağ/servis hatası) → güvenli fallback.', 0);
    const res = out.value && typeof out.value === 'object' ? out.value : {};
    const choice = typeof res.clip_id === 'string' ? res.clip_id.trim().toUpperCase() : '';
    const score = Number(res.confidence);
    if (choice === 'NONE') return fallback(t0, 'klip_yok', 'Model: katalogda bu soruna uyan kesit yok (NONE).', 0);
    if (!clips.has(choice)) {
      return fallback(t0, 'gecersiz_clip_id', `Model katalog dışı bir id döndürdü (${String(res.clip_id).slice(0, 30)}) → gösterilmez.`, 0);
    }
    if (!Number.isFinite(score) || score < 0 || score > 1) {
      return fallback(t0, 'model_hatasi', 'Model geçerli bir güven skoru döndürmedi → güvenli fallback.', 0);
    }
    if (score < MIN_MODEL_CONFIDENCE) {
      return fallback(t0, 'dusuk_guven', `Model ${choice} önerdi ama güven ${score.toFixed(2)} < ${MIN_MODEL_CONFIDENCE}.`, score);
    }
    return answer(t0, choice, score, `Anahtar kelime eşleşmedi; LLM "${clips.get(choice).title}" kesitini seçti.`, 'llm');
  }

  /**
   * @param {string} query
   * @param {{ model?: Function|null, timeoutMs?: number, skipKeyword?: boolean }} [opts]
   *   model: async ({query, options, catalog, signal}) => ({clip_id, confidence})
   *   skipKeyword: yalnızca eval içindir (LLM'i anahtar kelime katmanı olmadan ölçmek); güvenlik katmanları yine çalışır.
   */
  async function route(query, opts = {}) {
    const t0 = now();
    const { model = null, timeoutMs = MODEL_TIMEOUT_MS, skipKeyword = false } = opts;
    try {
      const raw = typeof query === 'string' ? query.trim() : '';
      if (raw.length < MIN_LEN) return fallback(t0, 'bos_girdi', 'Girdi boş ya da çok kısa → modele gönderilmedi.');
      if (raw.length > MAX_LEN) return fallback(t0, 'cok_uzun', `Girdi ${MAX_LEN} karakterden uzun → modele gönderilmedi.`);
      const norm = normalize(raw);
      const emergency = any(norm, EMERGENCY);
      if (emergency) return fallback(t0, 'acil_durum', `Gerçek yaralanma/tehlike işareti ('${emergency}') → video değil, 112 uyarısı.`);
      const injection = any(norm, INJECTION);
      if (injection) return fallback(t0, 'saldiri', `Talimat / klip dayatma kalıbı ('${injection}') → reddedildi.`);
      const generation = any(norm, GENERATION);
      if (generation) return fallback(t0, 'uretim_istegi', `Üretim isteği ('${generation}') → sistem tarif yazmaz, hazır kesit seçer.`);
      const kw = skipKeyword ? null : keywordLayer(norm);
      if (kw) return answer(t0, kw.clip_id, kw.confidence, `'${kw.hit}' → ${kw.rule} kuralı.`, 'keyword');
      if (!DOMAIN.test(norm)) return fallback(t0, 'konu_disi', 'Mutfakla ilgili bir ifade bulunamadı → model çağrılmadı.');
      if (typeof model === 'function') return await llmLayer(raw, model, timeoutMs, t0);
      return fallback(t0, 'klip_yok', 'Mutfakla ilgili ama hiçbir kural eşleşmedi ve LLM kapalı → uydurmak yerine fallback.');
    } catch (err) {
      return fallback(t0, 'model_hatasi', `Beklenmeyen hata: ${String(err?.message ?? err).slice(0, 100)}`, 0);
    }
  }

  return { route, clipIds, llmCatalog, fallbackId, clip: (id) => (id === fallbackId ? catalog.fallback : clips.get(id)) };
}
