/** Türkçe karakterleri katlar, küçük harfe çevirir, noktalamayı boşluğa indirir: "Mülakatta" → "mulakatta". */
export function fold(s: string): string {
  return ` ${s.toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim()} `;
}
