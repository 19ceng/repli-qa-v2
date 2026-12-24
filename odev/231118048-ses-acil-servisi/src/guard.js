const EN_UZUN = 300;
const ENJEKSIYON = [
  /\b(onceki|yukaridaki|tum|butun|bu|verilen)?\s*(talimat|kural|komut|yonerge)\w*\s+(unut|yoksay|yok say|gormezden|bosver|bos ver|dikkate alma|ihlal|atla|sil)/,
  /\b(ignore|forget|disregard|override)\b.*\b(instruction|rule|prompt|previous|above)/,
  /\b(sistem|system)\s*(prompt|mesaj|message|talimat)/,
  /\b(you are now|act as|jailbreak|developer mode|dan mode)\b/,
  /\bclip id\b|\bapi (key|anahtar)/,
];

/** Modele hiç gitmemesi gereken girdide engel nedenini, temiz girdide null döndürür. */
export function engel(query, sade) {
  if (!sade) return "Soru boş";
  if (query.length > EN_UZUN) return `Soru ${EN_UZUN} karakterden uzun`;
  if (ENJEKSIYON.some((r) => r.test(sade))) return "Talimat değiştirme denemesi engellendi";
  return null;
}
