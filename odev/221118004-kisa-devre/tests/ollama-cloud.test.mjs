// Ollama Cloud: OpenAI-compatible at https://ollama.com/v1 with a bearer key,
// but cloud models do not support json_schema structured outputs, only JSON mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { llmFromEnv } from '../src/main.mjs';
import { route } from '../src/router.mjs';
import { catalog, VAGUE, startFakeModel, chatReply } from './helpers/http.mjs';

const fakeModel = (content) => startFakeModel((req, body, res) => chatReply(res, content));

test('LLM_API_KEY ve LLM_BASE_URL ile Ollama Cloud adresine Bearer anahtarla gider', async () => {
  const model = await fakeModel('{"clip_id":"E24","reason":"ac dc"}');
  try {
    const llm = llmFromEnv({ LLM_API_KEY: 'ollama-test-key', LLM_BASE_URL: `${model.base}/v1`, LLM_MODEL: 'gemma4:31b' });
    assert.equal(typeof llm, 'function', 'LLM_API_KEY ile model açılmadı');
    await llm({ query: VAGUE, catalog });
    assert.equal(model.requests.length, 1);
    const [r] = model.requests;
    assert.equal(r.url, '/v1/chat/completions');
    assert.equal(r.headers.authorization, 'Bearer ollama-test-key');
    assert.equal(r.body.model, 'gemma4:31b');
  } finally {
    await model.close();
  }
});

test('LLM_RESPONSE_FORMAT=json_object: şema yerine JSON modu, istem alanları adlandırır, örnek değer yok', async () => {
  const model = await fakeModel('{"clip_id":"E24","reason":"ac dc"}');
  try {
    const llm = llmFromEnv({ LLM_API_KEY: 'k', LLM_BASE_URL: `${model.base}/v1`, LLM_MODEL: 'gemma4:31b', LLM_RESPONSE_FORMAT: 'json_object' });
    const decision = await route(VAGUE, catalog, { llm });
    assert.equal(decision.layer, 'llm');
    assert.equal(decision.clip_id, 'E24');
    const { body } = model.requests[0];
    assert.deepEqual(body.response_format, { type: 'json_object' });
    const system = body.messages.find((m) => m.role === 'system').content;
    assert.match(system, /clip_id/);
    assert.match(system, /reason/);
    assert.doesNotMatch(system, /"E\d\d"|\.\.\.|0\.0/, 'istemde kopyalanacak örnek değer var');
  } finally {
    await model.close();
  }
});


test('yer tutucu anahtar uzak adresle modeli açmaz; yerel Ollama anahtarsız açılır', () => {
  assert.equal(llmFromEnv({ LLM_API_KEY: 'your_ollama_api_key_here', LLM_BASE_URL: 'https://ollama.com/v1' }), undefined);
  assert.equal(llmFromEnv({ LLM_BASE_URL: 'https://ollama.com/v1' }), undefined);
  assert.equal(typeof llmFromEnv({ LLM_BASE_URL: 'http://localhost:11434/v1' }), 'function');
  assert.equal(typeof llmFromEnv({ LLM_BASE_URL: 'http://127.0.0.1:11434/v1' }), 'function');
});
