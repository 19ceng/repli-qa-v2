import { describe, expect, it, vi } from "vitest";
import { buildJevRequest, jevChoose } from "../src/core/jev";
import catalog from "../catalog.json";

describe("JEV isteği: yalnızca soru + clip_id/title/tags (enum)", () => {
  const req = buildJevRequest("jev-latest", "Mülakatta kendimi nasıl tanıtayım?");
  it("durum yalnızca soruyu taşır", () => expect(req.state).toEqual({ soru: "Mülakatta kendimi nasıl tanıtayım?" }));
  it("seçenekler tam olarak katalog kimlikleri (choice = enum)", () => {
    expect(req.questions.next_step.type).toBe("choice");
    expect(Object.keys(req.questions.next_step.criteria).sort()).toEqual((catalog.clips as any[]).map((c) => c.clip_id).sort());
  });
  it("her açıklama yalnızca başlık + etiketlerden oluşur, transkript gitmez, ≤255 karakter", () => {
    for (const c of catalog.clips as any[]) {
      if (c.clip_id === "FALLBACK") continue;
      const d = req.questions.next_step.criteria[c.clip_id];
      expect(d.startsWith(c.title.slice(0, 40))).toBe(true);
      expect(d).not.toContain(c.transcript.slice(0, 30));
      expect(d.length).toBeLessThanOrEqual(255);
    }
  });
  it("429 bir kez tekrar dener, zaman aşımında 'timeout' hatası verir", async () => {
    let n = 0;
    const f = vi.fn(async () => (n++ === 0 ? new Response("", { status: 429 }) : new Response(JSON.stringify({ answers: { next_step: { choice: "CV_ATS_11", confidence: 0.8 } } })))) as unknown as typeof fetch;
    expect((await jevChoose({ apiKey: "k", baseUrl: "http://x", model: "m", timeoutMs: 500, minConfidence: 0.45 }, "soru", f)).choice).toBe("CV_ATS_11");
    const slow = vi.fn((_u: any, init: any) => new Promise((_r, rej) => init.signal.addEventListener("abort", () => rej(new Error("abort"))))) as unknown as typeof fetch;
    await expect(jevChoose({ apiKey: "k", baseUrl: "http://x", model: "m", timeoutMs: 50, minConfidence: 0.45 }, "soru", slow)).rejects.toMatchObject({ code: "timeout" });
  });
});
