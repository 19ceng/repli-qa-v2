// Aşama 1b — açık anahtar kelime eşleşmesi (deterministik, LLM'siz).
// Desenler normalize edilmiş metne (Türkçe karaktersiz, küçük harf) uygulanır.
export const MIN_SCORE = 3.0;
export const MIN_MARGIN = 1.5;

export const RULES = {
  JULIENNE_01: [[/julien|julyen|jul?yen/, 4], [/(ince )?(cubuk|kibrit)/, 2], [/havuc/, 1]],
  BRUNOISE_01: [[/brunoise|brunuaz|bruno/, 4], [/(minik|ince|kucuk|mini) kup/, 3], [/kup (kup )?dogra/, 1.5]],
  MIREPOIX_01: [[/mirepoix|mirpua|mirepua/, 4], [/sogan havuc kereviz|havuc kereviz/, 3], [/kereviz/, 1.5], [/lezzet (tabani|karisim)|sos tabani/, 2]],
  SOGAN_DOGRAMA_01: [[/sogan/, 1.5], [/dogra|kes(me|ilir|mek|erim)|kup/, 1.5], [/sogan (nasil )?(dogra|kes)/, 2]],
  SOGAN_GOZ_01: [[/goz/, 3], [/yasar|yan(iyor|ma|mas)|aglama|agliyor|aglat/, 2], [/sogan/, 1]],
  CHIFFONADE_01: [[/chiffon|sifonad|sifon/, 4], [/fesl[ae]gen|nane|marul|ispanak|yaprak/, 1.5], [/serit|ince ince/, 1.5]],
  BICAK_BILEME_01: [[/bile(me|mek|nir|yeyim|yemiyorum)|bilenir|masat/, 4], [/bicak/, 1], [/kor|keskin|kesmiyor/, 1.5]],
  DOMATES_SOYMA_01: [[/domates/, 2], [/soy|kabug|kabuk/, 2]],
  SARIMSAK_EZME_01: [[/sarims(a|ag)/, 1.5], [/ez(me|mek|il|iyor|erim)|dov(me|mek|ul|up|er)|pure/, 2.5]],
  SARIMSAK_SOYMA_01: [[/sarims(a|ag)/, 1.5], [/soy|kabug|kabuk|zar/, 2.5]],
  BLANSLAMA_01: [[/blan(s|ch)|blanc/, 4], [/sok (hasla|soguk)|buzlu su/, 3], [/sebze.*(rengi|yesil)|rengi (kaybol|solu)/, 2]],
  ET_MUHURLEME_01: [[/muhurl|muhur|sear/, 4], [/\bet\b|\beti\b|etin|biftek|antrikot|bonfile/, 1.5], [/suyunu (sal|birak)|kizgin tava/, 2]],
  KARAMELIZE_SOGAN_01: [[/karameli/, 4], [/sogan/, 1]],
  AL_DENTE_01: [[/al ?dent|al ?dante/, 4], [/makarna|spagetti|penne/, 2], [/hasla|lapa|diri|yumusa/, 1]],
  PILAV_01: [[/pilav/, 3], [/pirinc/, 2], [/tane tane|lapa|yapis|su (oran|miktar)/, 1.5]],
  BENMARI_01: [[/benmari|bain ?marie|ben mari/, 4], [/cikolata/, 2], [/erit|yanmadan|topak/, 1.5]],
  SADE_YAG_01: [[/sade ?yag|saf ?yag|ghee|clarified/, 4], [/tereyag/, 1.5], [/sadeles|yanmayan yag/, 2]],
  BESAMEL_01: [[/besamel|bechamel|beshamel/, 4], [/beyaz sos|meyane|roux/, 3], [/topak|putur|sos/, 1]],
  POSE_YUMURTA_01: [[/pose|poached|cilbir/, 4], [/sirke|girdap/, 1.5], [/yumurta/, 1]],
  KAYISI_YUMURTA_01: [[/kayisi|rafadan|kati (kivam|yumurta)/, 3], [/yumurta/, 1], [/hasla|kac dakika|kac dk|sure/, 1.5]],
  YUMURTA_AKI_01: [[/yumurta ak|aki|akini/, 2.5], [/kar gibi|beze|kopur|cirp|sertles|mikser/, 2]],
  HAMUR_MAYA_TUZ_01: [[/maya/, 2.5], [/tuz/, 1.5], [/hamur|ekmek|kabarm/, 1]],
  HAMUR_YUVARLAMA_01: [[/beze/, 2], [/yuvarla|top (yap|haline)|sekil ver/, 2.5], [/hamur|pide/, 1]],
};

export function scoreAll(normalized) {
  const scores = [];
  for (const [clipId, rules] of Object.entries(RULES)) {
    let s = 0;
    const hits = [];
    for (const [re, w] of rules) if (re.test(normalized)) { s += w; hits.push(re.source); }
    if (s > 0) scores.push({ clipId, score: s, hits });
  }
  return scores.sort((a, b) => b.score - a.score);
}

// "Kesin" eşleşme: yeterince yüksek skor ve ikinciye karşı açık fark.
export function keywordDecision(normalized) {
  const ranked = scoreAll(normalized);
  const top = ranked[0];
  const second = ranked[1];
  if (!top) return { status: 'none', ranked };
  const margin = top.score - (second ? second.score : 0);
  if (top.score >= MIN_SCORE && (margin >= MIN_MARGIN || top.score >= 2 * (second ? second.score : 0))) {
    return { status: 'confident', top, margin, ranked };
  }
  return { status: 'ambiguous', top, margin, ranked };
}
