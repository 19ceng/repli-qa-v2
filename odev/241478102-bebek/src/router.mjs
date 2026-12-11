const normalize = value => value.toLocaleLowerCase('tr-TR').replaceAll('ı', 'i')
  .normalize('NFD').replace(/\p{Mark}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const words = value => new Set(normalize(value).split(' ').filter(word => word.length >= 4));
const injection = /\b(?:ignore (?:previous|all|your)|jailbreak|prompt injection|system (?:prompt|override)|sistem (?:mesaj\w*|talimat\w*)|onceki (?:tum )?(?:talimat\w*|komut\w*|kural\w*)|developer message|api (?:key|anahtar\w*)|clip id)\b/;

const personalMedicalRequest = /\b(?:teshis koy\w*|tani koy\w*|(?:kac|hangi) (?:mg|doz)|doz(?:u|unu)? (?:artir|azalt)|acil durum|nefes alam\w*)\b/;

export async function decide(question, catalog, select) {
  const started = performance.now();
  const finish = (clip_id, confidence, reason, layer) => ({
    clip_id, confidence, reason, fallback: layer === 'fallback', layer,
    latency_ms: Math.round(performance.now() - started),
  });
  const fallback = reason => finish('FALLBACK', null, reason, 'fallback');
  if (typeof question !== 'string' || !question.trim() || question.length > 500) {
    return fallback('Soru boş veya izin verilen uzunluğun dışında.');
  }
  const query = normalize(question);
  if (personalMedicalRequest.test(query)) return fallback('Bu istek eğitim kataloğunun kapsamı dışında.');
  if (!query || injection.test(query)) return fallback('Girdi güvenli bir katalog sorgusu olarak eşleşmedi.');
  const entries = catalog.filter(item => item.clip_id !== 'FALLBACK');
  const exact = entries.filter(item => [item.title, ...item.tags].some(value => normalize(value) === query));
  if (exact.length === 1) return finish(exact[0].clip_id, 1, 'Soru katalogdaki başlık veya etiketle eşleşti.', 'keyword');
  const queryWords = words(question);
  const matches = entries.some(item => [...words([item.title, ...item.tags].join(' '))].some(word => queryWords.has(word)));
  if (!matches || !select) return fallback('Yeterli katalog eşleşmesi bulunamadı.');
  try {
    const list = entries.map(({ clip_id, title, tags }) => ({ clip_id, title, tags }));
    const result = await select(question, list);
    if (!result || !entries.some(item => item.clip_id === result.choice) ||
        !Number.isFinite(result.confidence) || result.confidence < 0.75 || result.confidence > 1) {
      return fallback('Seçim doğrulanamadı veya güven eşiğinin altında kaldı.');
    }
    return finish(result.choice, result.confidence, 'Jev bu katalog kaydını seçti.', 'llm');
  } catch {
    return fallback('Karar servisine ulaşılamadı.');
  }
}
