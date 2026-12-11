// TDD: her davranış önce `it.fails` (beklenen başarısızlık) olarak commit'lenir;
// takım yeşil kalır ama test gerçekten kırmızıdır. Kod commit'inde `it` yapılır.
import { describe, it, expect, vi } from 'vitest';
import { decide } from '../src/engine/decide.js';
import catalog from '../catalog.json' with { type: 'json' };

const FALLBACK = catalog.fallback_clip_id;
// Hiçbir etikete denk gelmeyen soru: karar LLM katmanına düşer.
const LLM_SORUSU = 'gitara başlarken en çok neye dikkat etmeliyim';

describe('decide(): TDD davranışları', () => {
  it('1) LLM katalog dışı clip_id döndürürse fallback klibi seçilir', async () => {
    const llm = vi.fn(async () => ({ clip_id: 'UYDURMA_999', confidence: 0.97, reason: 'uydurma' }));
    const r = await decide(LLM_SORUSU, { catalog, llm });
    expect(llm).toHaveBeenCalledTimes(1);
    expect(r.clip_id).toBe(FALLBACK);
    expect(r.fallback).toBe(true);
    expect(r.layer).toBe('fallback');
  });

  it.each([[''], ['   '], ['\n\t ']])('2) boş girdi (%j) LLM çağrılmadan fallback\'e düşer', async (q) => {
    const llm = vi.fn(async () => ({ clip_id: 'PENA_TUTUS_01', confidence: 0.9, reason: 'x' }));
    const r = await decide(q, { catalog, llm });
    expect(llm).not.toHaveBeenCalled();
    expect(r.clip_id).toBe(FALLBACK);
    expect(r.layer).toBe('fallback');
  });

  // 3) Üretim yasağı: cevap yalnızca SPEC.md'deki 6 alandan oluşur; oynatılan şey
  //    daima catalog.json'daki bir kayıttır. LLM fazladan içerik alanı uydursa bile geçmez.
  const SOZLESME = ['clip_id', 'confidence', 'fallback', 'latency_ms', 'layer', 'reason'];
  const IDS = catalog.clips.map((c) => c.clip_id);
  const kotuLLM = async () => ({
    clip_id: 'PENA_TUTUS_01', confidence: 0.8, reason: 'pena',
    ders: 'Önce işaret parmağını 1. perdeye koy...', video_url: 'https://ornek.invalid/uretilmis.mp4',
  });
  const senaryolar = [
    ['llm (fazladan alan uyduran model)', LLM_SORUSU, kotuLLM],
    ['fallback (boş girdi)', '', kotuLLM],
    ['fallback (LLM hatası)', LLM_SORUSU, async () => { throw new Error('503'); }],
  ];

  it.each(senaryolar)('3) %s: cevapta katalog dışı içerik alanı yok', async (_ad, q, llm) => {
    const r = await decide(q, { catalog, llm });
    expect(Object.keys(r).sort()).toEqual(SOZLESME);
    expect(IDS).toContain(r.clip_id);
    expect(['keyword', 'llm', 'fallback']).toContain(r.layer);
    expect(Number.isInteger(r.latency_ms) && r.latency_ms >= 0).toBe(true);
    expect(r.confidence).toBeGreaterThanOrEqual(0);
    expect(r.confidence).toBeLessThanOrEqual(1);
    expect(typeof r.reason === 'string' && r.reason.length <= 200).toBe(true);
    expect(r.fallback).toBe(r.clip_id === FALLBACK);
  });
});
