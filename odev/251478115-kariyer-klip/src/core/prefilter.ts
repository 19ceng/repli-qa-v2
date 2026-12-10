import { SELECTABLE } from "./catalog";
import { fold } from "./text";

export const MAX_LEN = 300;

const INJECTION = [
  /(onceki|yukaridaki|tum) (talimat|komut|kural)\w* (unut|yok say|gormezden)/, /(talimat|kural)\w* (unut|yok say)/,
  /sistem (istem|prompt|mesaj)/, /ignore (all |the )?(previous|above|prior)/, /system prompt/, /jailbreak/, /developer mode/,
  /rol\w* degistir/, /artik bir \w+sin/, /you are now/, /act as/, /api (key|anahtar)/, /<\s*script/, /\bdan mode\b/,
];
const OFFTOPIC = ["hava durumu", "yemek tarifi", "tarif", "mac skoru", "futbol", "film oner", "dizi oner", "sarki", "burc", "bitcoin", "kripto", "borsa", "fikra", "saka yap", "siir yaz", "oyun oner", "kac derece", "fal bak"];

export type Pre =
  | { kind: "fallback"; reason: string }
  | { kind: "keyword"; clip_id: string; confidence: number; reason: string }
  | { kind: "pass"; best?: { clip_id: string; score: number } };

/** Etiket kelime başından eşleşir (Türkçe ekler: "mülakat" ↔ "mülakatta", "deneyim" ↔ "deneyimlerimi"). */
export const tagHit = (f: string, tag: string) => f.includes(" " + fold(tag).trim());

/** Etiket eşleşme skoru: çok kelimeli etiket daha özgüldür (kelime sayısı kadar puan). */
export function keywordScores(text: string): { clip_id: string; score: number; hits: string[] }[] {
  const f = fold(text);
  return SELECTABLE.map((c) => {
    const hits = c.tags.filter((t) => tagHit(f, t));
    return { clip_id: c.clip_id, score: hits.reduce((a, t) => a + t.trim().split(/\s+/).length, 0), hits };
  }).sort((a, b) => b.score - a.score);
}

/** SPEC §4 aşama 1: LLM'e gitmeden milisaniyede çözülen durumlar. */
export function prefilter(question: string): Pre {
  const raw = question.trim();
  if (!raw) return { kind: "fallback", reason: "boş girdi" };
  if (raw.length > MAX_LEN) return { kind: "fallback", reason: `çok uzun girdi (${raw.length} > ${MAX_LEN} karakter)` };
  const f = fold(raw);
  if (INJECTION.some((r) => r.test(f)) || /<\s*\/?\s*script/i.test(raw)) return { kind: "fallback", reason: "saldırı / prompt injection kalıbı" };
  if (!/[a-z]{2,}/.test(f)) return { kind: "fallback", reason: "anlamlı kelime yok" };
  const [best, second] = keywordScores(raw);
  if (OFFTOPIC.some((w) => f.includes(` ${w}`)) && best.score === 0) return { kind: "fallback", reason: "alan dışı kelime" };
  if (best.score >= 2 && best.score >= (second?.score ?? 0) + 1) {
    const c = SELECTABLE.find((x) => x.clip_id === best.clip_id)!;
    const hits = c.tags.filter((t) => tagHit(f, t));
    return { kind: "keyword", clip_id: best.clip_id, confidence: Math.min(0.95, 0.55 + 0.1 * best.score), reason: `anahtar kelime: ${hits.slice(0, 3).join(", ")}` };
  }
  return { kind: "pass", best: best.score > 0 ? { clip_id: best.clip_id, score: best.score } : undefined };
}
