// TDD: her davranış önce `it.fails` (beklenen başarısızlık) olarak commit'lenir;
// takım yeşil kalır ama test gerçekten kırmızıdır. Kod commit'inde `it` yapılır.
import { describe, it, expect, vi } from 'vitest';
import { decide } from '../src/engine/decide.js';
import catalog from '../catalog.json' with { type: 'json' };

const FALLBACK = catalog.fallback_clip_id;
// Hiçbir etikete denk gelmeyen soru: karar LLM katmanına düşer.
const LLM_SORUSU = 'mutfakta en çok neye dikkat etmeliyim';

describe('decide(): TDD davranışları', () => {
  it('1) LLM katalog dışı clip_id döndürürse fallback klibi seçilir', async () => {
    const llm = vi.fn(async () => ({ clip_id: 'UYDURMA_999', confidence: 0.97, reason: 'uydurma' }));
    const r = await decide(LLM_SORUSU, { catalog, llm });
    expect(llm).toHaveBeenCalledTimes(1);
    expect(r.clip_id).toBe(FALLBACK);
    expect(r.fallback).toBe(true);
    expect(r.layer).toBe('fallback');
  });

  it.fails.each([[''], ['   '], ['\n\t ']])('2) boş girdi (%j) LLM çağrılmadan fallback\'e düşer', async (q) => {
    const llm = vi.fn(async () => ({ clip_id: 'PILAV_01', confidence: 0.9, reason: 'x' }));
    const r = await decide(q, { catalog, llm });
    expect(llm).not.toHaveBeenCalled();
    expect(r.clip_id).toBe(FALLBACK);
    expect(r.layer).toBe('fallback');
  });
});
