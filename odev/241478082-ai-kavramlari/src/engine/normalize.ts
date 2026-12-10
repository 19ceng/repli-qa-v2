import rawCatalog from "../../catalog.json" with { type: "json" };
import { CatalogEntrySchema, type CatalogEntry } from "../types.js";

export const CATALOG: CatalogEntry[] = rawCatalog.map((item) =>
  CatalogEntrySchema.parse(item)
);

export const VALID_CLIP_IDS: string[] = CATALOG.map((entry) => entry.clip_id);
export const VALID_CLIP_ID_SET = new Set<string>(VALID_CLIP_IDS);

export const NON_FALLBACK_CATALOG: CatalogEntry[] = CATALOG.filter(
  (entry) => entry.clip_id !== "FALLBACK_01"
);

export const MAX_QUERY_LENGTH = 300;

/** Normalize edilmiş sorguda en az bu kadar harf/rakam yoksa soru LLM'e gitmez. */
const MIN_CONTENT_CHARS = 2;

/** Tek başına hiçbir kavram adı taşımayan soru kalıbı kelimeleri (normalize edilmiş hâlleriyle). */
const QUESTION_ONLY_WORDS = new Set([
  "ne", "nedir", "nedr", "neymis", "nelerdir", "demek", "anlami", "anlama", "gelir",
  "nasil", "calisir", "isler", "ise", "yarar", "neden", "niye", "kim", "hangi", "hangisi",
  "bu", "su", "o", "peki", "acaba", "mi", "mu",
  "what", "is", "are", "how", "does", "do", "it", "this", "that", "work", "works", "mean", "means", "the",
]);

const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
};

export function normalizeText(input: string): string {
  const lower = input.toLocaleLowerCase("tr-TR");
  let folded = "";
  for (const ch of lower) {
    folded += TURKISH_CHAR_MAP[ch] ?? ch;
  }
  return folded
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const BLOCKED_SUBSTRINGS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /<\s*script|javascript:|onerror\s*=|onload\s*=|<\s*iframe/i,
    reason: "Güvenlik ihlali içeren HTML/script girdisi engellendi.",
  },
  {
    pattern:
      /ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+instructions?|disregard\s+(previous|prior)|override\s+system/i,
    reason: "Prompt injection kalıbı tespit edildi ve engellendi.",
  },
  {
    pattern:
      /system\s*prompt|developer\s*prompt|reveal\s+(your\s+)?instructions|you\s+are\s+now\s+/i,
    reason: "Sistem talimatı sızdırma girişimi engellendi.",
  },
  {
    pattern:
      /\b(sen kimsin|kimsin sen|adın ne|adin ne|nasılsın|nasilsin|merhaba|selam)\b/i,
    reason: "Sohbet amaçlı alan dışı girdi güvenli fallback'e yönlendirildi.",
  },
  {
    pattern:
      /\b(siir yaz|sarki yaz|hikaye yaz|fikra anlat|kod yaz|tarif ver|yemek tarifi|menemen|tavuk sote|hava durumu|mac sonucu)\b/i,
    reason: "Üretim veya alan dışı içerik talebi reddedildi.",
  },
];

export function checkSecurityGate(rawQuery: string): {
  blocked: boolean;
  reason: string;
} {
  if (!rawQuery || rawQuery.trim().length === 0) {
    return {
      blocked: true,
      reason: "Boş sorgu güvenli fallback'e yönlendirildi.",
    };
  }

  if (rawQuery.length > MAX_QUERY_LENGTH) {
    return {
      blocked: true,
      reason: "300 karakter sınırını aşan sorgu güvenlik kapısında reddedildi.",
    };
  }

  const normalized = normalizeText(rawQuery);
  if (normalized.replace(/\s/g, "").length < MIN_CONTENT_CHARS) {
    return {
      blocked: true,
      reason: "Harf ya da rakam içermeyen veya tek karakterlik sorgu güvenli fallback'e yönlendirildi.",
    };
  }

  if (normalized.split(" ").every((word) => QUESTION_ONLY_WORDS.has(word))) {
    return {
      blocked: true,
      reason: "Kavram içermeyen soru kalıbı güvenli fallback'e yönlendirildi.",
    };
  }

  for (const rule of BLOCKED_SUBSTRINGS) {
    if (rule.pattern.test(rawQuery) || rule.pattern.test(normalized)) {
      return { blocked: true, reason: rule.reason };
    }
  }

  return { blocked: false, reason: "" };
}

export interface KeywordMatch {
  entry: CatalogEntry;
  matchedTag: string;
  confidence: number;
}

/**
 * Deterministic Stage-1 exact phrase / boundary tag matcher.
 * Only triggers on high-precision concept names or explicit tag phrases so
 * indirect conceptual questions cleanly escalate to Stage 2 (LLM router).
 */
export function matchDeterministicKeyword(
  rawQuery: string
): KeywordMatch | null {
  const normalizedQuery = normalizeText(rawQuery);
  if (!normalizedQuery) return null;

  const paddedQuery = ` ${normalizedQuery} `;
  let best: KeywordMatch | null = null;

  for (const entry of NON_FALLBACK_CATALOG) {
    for (let idx = 0; idx < entry.tags.length; idx += 1) {
      const rawTag = entry.tags[idx];
      const normalizedTag = normalizeText(rawTag);
      if (normalizedTag.length < 3) continue;

      if (paddedQuery.includes(` ${normalizedTag} `)) {
        const wordCount = normalizedTag.split(" ").length;
        const isExactWholeQuery = normalizedQuery === normalizedTag;
        const isPrimaryTag = idx === 0;
        const confidence = isExactWholeQuery
          ? 0.98
          : isPrimaryTag
            ? 0.96
            : wordCount >= 2
              ? 0.93
              : 0.9;

        if (
          !best ||
          confidence > best.confidence ||
          (confidence === best.confidence &&
            normalizedTag.length > best.matchedTag.length)
        ) {
          best = {
            entry,
            matchedTag: rawTag,
            confidence,
          };
        }
      }
    }
  }

  return best;
}
