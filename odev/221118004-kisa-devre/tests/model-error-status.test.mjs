// The live site answered "model hatası (HTTP 400)" for every model call. Google's error body carries a
// fixed status word (INVALID_ARGUMENT for a bad key, FAILED_PRECONDITION for an unsupported location).
// That word, never the free text, must be in the reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLlm } from '../src/llm.mjs';
import { route } from '../src/router.mjs';
import { catalog, VAGUE } from './helpers/http.mjs';

const replying = (status, body) => async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const llmWith = (fetch) => createLlm({ apiKey: 'AIzaTESTKEY0001', model: 'm', baseUrl: 'https://llm.example/v1', fetch });

test('Google hata gövdesindeki durum kelimesi gerekçede görünür, serbest metin görünmez', async () => {
  const location = replying(400, [{ error: { code: 400, message: 'User location is not supported for the API use.', status: 'FAILED_PRECONDITION' } }]);
  const d = await route(VAGUE, catalog, { llm: llmWith(location) });
  assert.equal(d.reason, 'model hatası (HTTP 400 FAILED_PRECONDITION)');

  const key = replying(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } });
  assert.equal((await route(VAGUE, catalog, { llm: llmWith(key) })).reason, 'model hatası (HTTP 400 INVALID_ARGUMENT)');
});
