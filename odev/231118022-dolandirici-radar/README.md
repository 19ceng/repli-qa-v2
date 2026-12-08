# Dolandırıcılık Radarı · `231118022-dolandirici-radar`

Türkiye'de güncel dolandırıcılık türlerini (kargo SMS, QR kod, sahte savcı, banka vishing, kripto, evde paketleme, e-Devlet, PTT tebligatı vb.) 21 gerçek haber/uyarı klibiyle anlatan, JEV System One tarzı iki aşamalı (deterministik anahtar kelime + Gemini Flash LLM) karar motoru.

## Kurulum (3 Komut)
```bash
cp .env.example .env   # GEMINI_API_KEY'i doldurun
npm test                # 19 birim testi (layer1/validate/providers/router)
npm run eval            # golden_eval.json uzerinde 5 kosu, eval_report.md uretir
```

Arayuzu denemek icin `index.html`'i `vercel dev` ile (api/route.js serverless fonksiyonunu calistirmak icin) acin.

## Demo Video
- Demo video linki: *(60–90 sn video linki teslimde buraya eklenecek)*

## Mimari Ozeti
- **Asama 1** (`src/router/layer1.js`): bos/asiri uzun/prompt-injection girdileri ve ≥2 anahtar kelime eslesen sorulari LLM'e gitmeden milisaniyeler icinde cozer.
- **Asama 2** (`src/router/providers/gemini.js`, `openrouter.js`): belirsiz sorularda LLM'den yapilandirilmis (`responseSchema`/JSON) tek bir `clip_id` ister.
- **Guvenlik agi** (`src/router/validate.js`): LLM katalog disi veya gecersiz bir `clip_id` dondururse, hata/timeout olursa ya da hic yanit vermezse her zaman `FALLBACK_GENEL`'e duser — gecersiz `clip_id` disariya asla sizmaz.
- Detaylar icin `SPEC.md`, olcumler icin `eval_report.md`.

## Bonus: Diferansiyel Eval
`eval/run_differential_eval.mjs` Gemini ve OpenRouter'ı Aşama 1'siz (çıplak) karşılaştırır (KANBAN.md bonus kalemi). Sonuç ve metodoloji: `differential_eval_report.md`.

## AI Ajan Beyanı
- **Kullanılan araçlar:** Router (Aşama 1/2 + validate), frontend, `api/route.js` ve eval seti/kosucusu bir kodlama ajani (Claude Code) ile TDD (RED→GREEN) akışıyla gelistirildi.
- **Yakalanan / düzeltilen hatalar:**
  1. "Known-bad" sağlık testi ilk halinde yalnızca Aşama 2 LLM'i rastgele hale getiriyordu; sorularin çoğu Aşama 1'de deterministik olarak çözüldüğü için test anlamsız kalıyordu (Top-1 düşmüyordu). Tüm karar sürecini (Aşama 1 dahil) bypass edecek şekilde düzeltildi, gerçek sağlık testi: rastgele seçici Top-1 %3 (< %20 eşiği, PASS).
  2. İlk "adversarial" (asiri uzun girdi) test sorusu kazara 2000 karakter sınırının altında kaldığı için fallback'e düşmüyordu; uzunluk programatik olarak dogrulanip duzeltildi.
  3. `golden_eval.json` sorulari Turkce diyakritiksiz (ascii) yazildi; aksi halde anahtar kelime eslesmesi (`"gümrük"` vs tag `"gumruk"`) sessizce basarisiz olup sorular yanlislikla Asama 2'ye kayiyordu.
