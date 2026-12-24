const HARF = { ı: "i", ğ: "g", ü: "u", ş: "s", ö: "o", ç: "c", â: "a", î: "i", û: "u" };

/** Küçük harf, Türkçe karaktersiz, noktalamasız, tek boşluklu metin. */
export function sadelestir(metin) {
  if (typeof metin !== "string") return "";
  return metin
    .toLocaleLowerCase("tr")
    .replace(/[ığüşöçâîû]/g, (h) => HARF[h])
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
