import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { byId, catalog, FALLBACK_ID } from "../src/catalog.js";
import { decide } from "../src/decide.js";

// Gerçek HTTP üzerinden konuşan yerel sahte sağlayıcı; ağ ve anahtar gerekmez.
let sunucu, url, cevapla, gelen;
const icerik = (o) => ({ choices: [{ message: { content: JSON.stringify(o) } }], usage: { prompt_tokens: 1700, completion_tokens: 20 } });
before(async () => {
  sunucu = createServer(async (req, res) => {
    let b = "";
    for await (const p of req) b += p;
    gelen = JSON.parse(b);
    cevapla(res);
  });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${sunucu.address().port}`;
});
after(() => {
  sunucu.closeAllConnections();
  sunucu.close();
});
beforeEach(() => {
  cevapla = (res) => res.end(JSON.stringify(icerik({ clip_id: "FAZ_TERS_01", confidence: 0.8 })));
});
const istemci = async (ek = {}) => (await import("../src/llm.js")).llmIstemcisi({ url, key: "test", model: "sahte", ...ek });
const SORU = "davulun tınısı garip";

test("istem yalnızca soru ile clip_id, title ve tags içerir; çıktı enum ile sınırlıdır", async () => {
  const s = await (await istemci())(SORU);
  assert.equal(s.clip_id, "FAZ_TERS_01");
  assert.deepEqual(gelen.response_format.json_schema.schema.properties.clip_id.enum, [...byId.keys()]);
  const metin = JSON.stringify(gelen.messages);
  assert.ok(metin.includes(SORU));
  for (const c of catalog.clips) {
    assert.ok(metin.includes(c.clip_id) && metin.includes(c.title));
    assert.ok(!metin.includes(c.transcript.slice(0, 40)) && !metin.includes(c.video_id));
  }
});

test("token sayısı ve maliyet ölçülür", async () => {
  const s = await (await istemci({ fiyat: [0.1, 0.3] }))(SORU);
  assert.deepEqual([s.usage.tokens_in, s.usage.tokens_out], [1700, 20]);
  assert.ok(Math.abs(s.usage.cost_usd - 0.000176) < 1e-9);
});

test("HTTP hatası, bozuk JSON ve zaman aşımı yedek klibe düşer", async () => {
  const llm = await istemci({ timeoutMs: 150 });
  const durumlar = [
    [(res) => { res.statusCode = 429; res.end("{}"); }, /HTTP 429/],
    [(res) => res.end("<html>"), /okunamadı/],
    [(res) => res.end(JSON.stringify({ choices: [{ message: { content: "Tabii! Cevap: POP" } }] })), /okunamadı/],
    [(res) => { res.write("{"); }, /150 ms/],
  ];
  for (const [f, neden] of durumlar) {
    cevapla = f;
    const d = await decide(SORU, { llm });
    assert.equal(d.clip_id, FALLBACK_ID);
    assert.match(d.reason, neden);
    assert.ok(d.latency_ms < 1000);
  }
});

test("anahtar yoksa istemci kurulmaz", async () => {
  const { ortamdan } = await import("../src/llm.js");
  assert.equal(ortamdan({}), undefined);
  assert.equal(typeof ortamdan({ OPENROUTER_API_KEY: "x" }), "function");
  assert.equal(typeof ortamdan({ GEMINI_API_KEY: "x" }), "function");
});

test("OpenRouter'da düşünme kapatılır, Gemini'ye bu alan gönderilmez", { todo: true }, async (t) => {
  const { ortamdan } = await import("../src/llm.js");
  const govdeler = [];
  t.mock.method(globalThis, "fetch", async (_, o) => {
    govdeler.push(JSON.parse(o.body));
    return Response.json(icerik({ clip_id: "FAZ_TERS_01", confidence: 0.8 }));
  });
  await ortamdan({ OPENROUTER_API_KEY: "x" })(SORU);
  await ortamdan({ GEMINI_API_KEY: "x" })(SORU);
  // Düşünen modeller 100 token'lık sınırı düşünmeye harcayıp boş yanıt dönüyordu.
  assert.deepEqual(govdeler[0].reasoning, { enabled: false });
  assert.ok(!("reasoning" in govdeler[1]));
});
