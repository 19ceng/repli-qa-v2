// Aşama 2: Gemini Flash seçici (yalnızca sunucuda çalışır; anahtar istemciye gitmez).
// TDD: önce testler (tests/gemini.test.js).

export function createGeminiSelector({ apiKey, model, fetchImpl = fetch, onUsage } = {}) {
  return async () => {
    throw new Error('createGeminiSelector(): henüz yazılmadı');
  };
}
