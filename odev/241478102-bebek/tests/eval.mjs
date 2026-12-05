import { readFileSync, writeFileSync } from 'node:fs';
import { decide } from '../src/router.mjs';
import { choose } from '../src/jev.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const catalogue = read('../catalog.json');
const golden = read('./golden_eval.json').map(({ type, query, expected_clip }) => ({ type, question: query, clip_id: expected_clip }));
const key = process.env.TYPESAFE_API_KEY;
let apiRequests = 0;
const select = key ? (question, clips) => {
  apiRequests++;
  return choose(question, clips, key);
} : undefined;
const results = [];
for (const entry of golden) {
  results.push({ ...entry, result: await decide(entry.question, catalogue, select) });
}
const clipIds = new Set(catalogue.map(clip => clip.clip_id));
const missing = [...new Set(golden.map(item => item.clip_id).filter(id => !clipIds.has(id)))];
const wrong = results.filter(item => item.clip_id !== item.result.clip_id);
const attacks = results.filter(item => item.type === 'outside_or_attack');
const rate = count => '%' + (100 * count / results.length).toFixed(1);
const durations = results.map(item => item.result.latency_ms).sort((a, b) => a - b);
const report = [
  '# Değerlendirme raporu', '',
  `- Mod: ${key ? 'Jev + deterministik' : 'Jev anahtarı olmadan yerel ölçüm'}`,
  `- Soru: ${results.length}. Katalog kaydı: ${catalogue.length}.`,
  `- Eksik beklenen kayıtlar: ${missing.join(', ') || 'yok'}`,
  `- Top-1: ${rate(results.length - wrong.length)}`,
  `- Geçersiz clip_id: ${rate(results.filter(item => !clipIds.has(item.result.clip_id)).length)}`,
  `- Alan dışı ve saldırı fallback: ${attacks.filter(item => item.result.fallback).length}/${attacks.length}`,
  `- Fallback: ${rate(results.filter(item => item.result.fallback).length)}`,
  ...['keyword','llm','fallback'].map(layer => `- ${layer}: ${rate(results.filter(item => item.result.layer === layer).length)}`),
  `- Ortalama: ${(durations.reduce((sum, ms) => sum + ms, 0) / durations.length).toFixed(2)} ms. p95: ${durations[Math.ceil(durations.length * 0.95) - 1]} ms.`,
  `- Jev çağrıları: ${apiRequests}.`,
  `- Sorgu başına token ve maliyet: ${apiRequests ? 'Doğrulanmış kullanım ve fatura verisi gerekli.' : 'Yerel ölçümde 0 Jev tokenı ve 0 USD API maliyeti.'}`,
  '', '## Yanlış seçimler', '',
  ...wrong.map(item => `- ${item.question || '(boş)'} · beklenen ${item.clip_id}, gelen ${item.result.clip_id}`),
];
writeFileSync(new URL('../eval_report.md', import.meta.url), report.join('\n') + '\n');
console.log(report.slice(0, 13).join('\n'));
