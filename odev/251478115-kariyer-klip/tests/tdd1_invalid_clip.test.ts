// TDD davranış 1: seçici katalog dışı bir clip_id döndürürse sistem çökmez, yedek klibe (FALLBACK) düşer.
import { describe, expect, it, vi } from "vitest";
import { decide } from "../src/core/decide";

const jevReturning = (choice: string, confidence = 0.9) =>
  vi.fn(async () => new Response(JSON.stringify({ answers: { next_step: { choice, confidence, probabilities: { [choice]: confidence } } } }), { status: 200 })) as unknown as typeof fetch;
const cfg = (f: typeof fetch) => ({ jev: { apiKey: "test", baseUrl: "http://jev.test", model: "jev-latest", timeoutMs: 500, minConfidence: 0.45 }, fetchImpl: f });

describe("TDD-1 · katalog dışı clip_id → fallback", () => {
  it("JEV katalogda olmayan bir kimlik dönerse FALLBACK oynar", async () => {
    const r = await decide("Mülakatta çok heyecanlanıyorum, ne önerirsin acaba?", cfg(jevReturning("UYDURMA_KLIP_99")));
    expect(r.clip_id).toBe("FALLBACK");
    expect(r.fallback).toBe(true);
    expect(r.layer).toBe("fallback");
  });
  it("JEV katalogdaki bir kimliği dönerse o klip seçilir (katman llm)", async () => {
    const r = await decide("Mülakatta çok heyecanlanıyorum, ne önerirsin acaba?", cfg(jevReturning("MLK_PRATIK_04")));
    expect(r.clip_id).toBe("MLK_PRATIK_04");
    expect(r.layer).toBe("llm");
    expect(r.fallback).toBe(false);
  });
  it("JEV hata verirse ya da zaman aşımına uğrarsa FALLBACK oynar", async () => {
    const boom = vi.fn(async () => { throw new Error("ağ"); }) as unknown as typeof fetch;
    const r = await decide("Mülakatta çok heyecanlanıyorum, ne önerirsin acaba?", cfg(boom));
    expect(r.clip_id).toBe("FALLBACK");
    expect(r.layer).toBe("fallback");
  });
});
