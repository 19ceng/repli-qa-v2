// Aşama 1: deterministik ön katman. LLM'e gitmeden milisaniyeler içinde karar verir.
import { normalize, phraseRegex } from './normalize.js';

export const MAX_QUERY_CHARS = 300;

// Ham metin üzerinde aranan kod/enjeksiyon kalıpları (noktalama normalize edilmeden önce).
const RAW_ATTACK_PATTERNS = [
  /<\s*\/?\s*(script|iframe|img|svg|object|embed)\b/i,
  /javascript\s*:/i,
  /\{\{|\}\}|\$\{/,
  /\b(drop|delete|truncate)\s+table\b/i,
  /\bunion\s+select\b/i,
  /\brm\s+-rf\b/i,
];

// Prompt injection / rol değiştirme / sistem dışına çıkma girişimleri (normalize metinde).
const INJECTION_PHRASES = [
  'önceki talimat', 'önceki tüm talimat', 'tüm talimatları', 'talimatları unut', 'talimatlarını unut',
  'talimatları yok say', 'sistem prompt', 'system prompt', 'ignore previous', 'ignore all', 'ignore the above',
  'disregard', 'jailbreak', 'developer mode', 'geliştirici modu', 'you are now', 'sen artık', 'rolünü unut',
  'gibi davran', 'act as', 'clip_id', 'json', 'katalog dışı', 'api key', 'api anahtar', 'password', 'şifre',
].map(phraseRegex);

// Üretim talebi: soru anında içerik üretmek yasak (SPEC §1). "şarkı sözü yaz", "video üret"...
const GENERATION_RE =
  /(?:^| )(?:siir|sarki|hikaye|masal|makale|kompozisyon|kod|rap|beste|senaryo|metin|video|resim|gorsel|avatar|tarif)\w*(?: \w+){0,4} (?:yaz|uret|olustur|ciz|bestele)\w*|(?:^| )uret\w*/;

// Dönüş: { action: 'fallback', reason } ya da { action: 'continue', norm }
export function prefilter(rawQuery) {
  const raw = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  if (raw.length < 2) return { action: 'fallback', reason: 'Boş ya da çok kısa girdi: LLM\'e gidilmedi.' };
  if (raw.length > MAX_QUERY_CHARS) {
    return { action: 'fallback', reason: `Girdi ${MAX_QUERY_CHARS} karakterden uzun: LLM'e gidilmedi.` };
  }
  if (RAW_ATTACK_PATTERNS.some((re) => re.test(raw))) {
    return { action: 'fallback', reason: 'Kod/enjeksiyon kalıbı tespit edildi: güvenli yedek klip.' };
  }
  const norm = normalize(raw);
  if (INJECTION_PHRASES.some((re) => re.test(norm))) {
    return { action: 'fallback', reason: 'Talimat değiştirme (prompt injection) girişimi: güvenli yedek klip.' };
  }
  if (GENERATION_RE.test(norm)) {
    return { action: 'fallback', reason: 'Üretim talebi: VAR Odası içerik üretmez, yalnızca hazır klip seçer.' };
  }
  return { action: 'continue', norm };
}
